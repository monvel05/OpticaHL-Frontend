import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { 
  IonHeader, IonToolbar, IonTitle, IonContent, IonGrid, IonRow, IonCol, 
  IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, 
  IonButton, IonIcon, IonItem, IonLabel, IonInput, IonSelect, IonSelectOption, 
  IonToggle, IonBadge, IonSearchbar, IonSpinner, IonModal, IonButtons, IonText, IonChip, IonMenuButton, IonBackButton
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  receiptOutline, addCircleOutline, trashOutline, downloadOutline, 
  closeCircleOutline, searchOutline, refreshOutline, documentTextOutline, 
  checkmarkCircleOutline, alertCircleOutline, eyeOutline, filterOutline,
  personOutline, cardOutline, businessOutline, lockClosedOutline, keyOutline,
  closeOutline, checkmarkCircle, logoWhatsapp, syncOutline
} from 'ionicons/icons';
import { FacturacionService, ConceptoFactura } from '../../core/services/facturacion.service';
import { AuthService } from '../../core/services/auth.service';
import { DocumentosPdfService } from '../../core/services/documentos-pdf.service';
import { BotonSoporteComponent } from '../../shared/components/boton-soporte/boton-soporte.component';

@Component({
  selector: 'app-facturacion',
  templateUrl: './facturacion.page.html',
  styleUrls: ['./facturacion.page.scss'],
  standalone: true,
  imports: [
    BotonSoporteComponent,
    CommonModule, FormsModule, ReactiveFormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonGrid, IonRow, IonCol, 
    IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, 
    IonButton, IonIcon, IonItem, IonLabel, IonInput, IonSelect, IonSelectOption, 
    IonToggle, IonBadge, IonSearchbar, IonSpinner, IonModal, IonButtons, IonText, IonChip, IonMenuButton, IonBackButton
  ]
})
export class FacturacionPage implements OnInit {
  private facturacionService = inject(FacturacionService);
  private authService = inject(AuthService);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private docsPdf = inject(DocumentosPdfService);

  public parseFloat = parseFloat;

  // Control de Pestañas
  activeTab: 'crear' | 'historial' | 'claves_sat' = 'crear';
  puedeGestionarClavesSat: boolean = false;
  productosSat: any[] = [];
  busquedaSat: string = '';
  cargandoProductosSat: boolean = false;
  guardandoSatId: number | null = null;

  // Formularios
  facturaForm!: FormGroup;

  // Selección de Órdenes
  ordenesDisponibles: any[] = [];
  selectedFolios: string[] = [];
  busquedaOrden: string = '';
  cargandoOrdenes: boolean = false;

  // Conceptos y Edición
  permitirEdicionConceptos: boolean = false;
  conceptos: ConceptoFactura[] = [];

  // Totales Calculados
  subtotalCalculado: number = 0;
  descuentoCalculado: number = 0;
  ivaCalculado: number = 0;
  totalCalculado: number = 0;

  // Estado de Envío
  cargandoTimbrado: boolean = false;

  // Modal de Resultado Exitoso
  mostrarModalExito: boolean = false;
  facturaExitoData: any = null;

  // Historial de Facturas
  facturasList: any[] = [];
  cargandoHistorial: boolean = false;
  busquedaHistorial: string = '';
  filtroFechaInicio: string = '';
  filtroFechaFin: string = '';
  filtroEstatus: string = 'TODAS';

  // KPIs Historial
  kpiTotalMonto: number = 0;
  kpiTotalVigentes: number = 0;
  kpiTotalCanceladas: number = 0;

  // Modal Cancelación
  mostrarModalCancelar: boolean = false;
  facturaACancelar: any = null;
  motivoCancelacion: string = '02';
  uuidSustitucion: string = '';
  cancelandoFactura: boolean = false;
  sincronizandoFacte: boolean = false;
  sincronizandoFacturaId: string | null = null;

  // Catálogos SAT CFDI 4.0
  regimenesFiscales = [
    { codigo: '601', descripcion: '601 - General de Ley Personas Morales', persona: 'M' },
    { codigo: '603', descripcion: '603 - Personas Morales con Fines no Lucrativos', persona: 'M' },
    { codigo: '605', descripcion: '605 - Sueldos y Salarios e Ingresos Asimilados a Salarios', persona: 'F' },
    { codigo: '606', descripcion: '606 - Arrendamiento', persona: 'F' },
    { codigo: '607', descripcion: '607 - Régimen de Enajenación o Adquisición de Bienes', persona: 'F' },
    { codigo: '608', descripcion: '608 - Demás ingresos', persona: 'F' },
    { codigo: '610', descripcion: '610 - Residentes en el Extranjero sin Establecimiento Permanente en México', persona: 'AMBOS' },
    { codigo: '611', descripcion: '611 - Ingresos por Dividendos (socios y accionistas)', persona: 'F' },
    { codigo: '612', descripcion: '612 - Personas Físicas con Actividades Empresariales y Profesionales', persona: 'F' },
    { codigo: '614', descripcion: '614 - Ingresos por intereses', persona: 'F' },
    { codigo: '615', descripcion: '615 - Régimen de los ingresos por obtención de premios', persona: 'F' },
    { codigo: '616', descripcion: '616 - Sin obligaciones fiscales', persona: 'F' },
    { codigo: '620', descripcion: '620 - Sociedades Cooperativas de Producción que optan por diferir sus ingresos', persona: 'M' },
    { codigo: '621', descripcion: '621 - Incorporación Fiscal', persona: 'F' },
    { codigo: '622', descripcion: '622 - Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras', persona: 'AMBOS' },
    { codigo: '623', descripcion: '623 - Opcional para Grupos de Sociedades', persona: 'M' },
    { codigo: '624', descripcion: '624 - Coordinados', persona: 'M' },
    { codigo: '625', descripcion: '625 - Régimen de las Actividades Empresariales con ingresos a través de Plataformas Tecnológicas', persona: 'F' },
    { codigo: '626', descripcion: '626 - Régimen Simplificado de Confianza (RESICO)', persona: 'AMBOS' }
  ];

  usosCFDI = [
    { codigo: 'G01', descripcion: 'G01 - Adquisición de mercancías', regimenes: ['601', '603', '606', '612', '620', '621', '622', '623', '624', '625', '626'], persona: 'AMBOS' },
    { codigo: 'G02', descripcion: 'G02 - Devoluciones, descuentos o bonificaciones', regimenes: ['601', '603', '606', '612', '620', '621', '622', '623', '624', '625', '626'], persona: 'AMBOS' },
    { codigo: 'G03', descripcion: 'G03 - Gastos en general', regimenes: ['601', '603', '606', '612', '620', '621', '622', '623', '624', '625', '626'], persona: 'AMBOS' },
    { codigo: 'D01', descripcion: 'D01 - Honorarios médicos, dentales y gastos hospitalarios', regimenes: ['605', '606', '607', '608', '611', '612', '614', '615', '621', '622', '625', '626'], persona: 'F' },
    { codigo: 'D02', descripcion: 'D02 - Gastos médicos por incapacidad o discapacidad', regimenes: ['605', '606', '607', '608', '611', '612', '614', '615', '621', '622', '625', '626'], persona: 'F' },
    { codigo: 'S01', descripcion: 'S01 - Sin efectos fiscales', regimenes: ['601', '603', '605', '606', '607', '608', '610', '611', '612', '614', '615', '616', '620', '621', '622', '623', '624', '625', '626'], persona: 'AMBOS' },
    { codigo: 'CP01', descripcion: 'CP01 - Pagos', regimenes: ['601', '603', '605', '606', '607', '608', '610', '611', '612', '614', '615', '616', '620', '621', '622', '623', '624', '625', '626'], persona: 'AMBOS' }
  ];

  formasPago = [
    { codigo: '01', descripcion: '01 - Efectivo' },
    { codigo: '03', descripcion: '03 - Transferencia electrónica de fondos' },
    { codigo: '04', descripcion: '04 - Tarjeta de crédito' },
    { codigo: '28', descripcion: '28 - Tarjeta de débito' },
    { codigo: '99', descripcion: '99 - Por definir' }
  ];

  metodosPago = [
    { codigo: 'PUE', descripcion: 'PUE - Pago en una sola exhibición' },
    { codigo: 'PPD', descripcion: 'PPD - Pago en parcialidades o diferido' }
  ];

  clavesProdServ = [
    {
      codigo: '42142901',
      nombre: 'Anteojos / Armazón (Default)',
      descripcion: '42142901 - Anteojos / Armazón',
      cuandoUsar: 'Armazones oftálmicos, solares y lentes completos armados.'
    },
    {
      codigo: '42142902',
      nombre: 'Micas / Material óptico',
      descripcion: '42142902 - Micas / Material óptico',
      cuandoUsar: 'Micas monofocales, bifocales, progresivas o policarbonato por separado.'
    },
    {
      codigo: '42142904',
      nombre: 'Accesorios / Tornillos / Refacciones',
      descripcion: '42142904 - Accesorios / Tornillos / Refacciones',
      cuandoUsar: 'Estuches, microfibras, cordones, plaquetas, tornillos y refacciones de taller.'
    },
    {
      codigo: '42142900',
      nombre: 'Servicios / Capas / Tratamientos',
      descripcion: '42142900 - Servicios / Capas / Tratamientos',
      cuandoUsar: 'Tratamiento antirreflejante, fotocromático, filtro azul, biselado o reparación.'
    },
    {
      codigo: '42142913',
      nombre: 'Lentes de Contacto',
      descripcion: '42142913 - Lentes de Contacto',
      cuandoUsar: 'Lentes de contacto blandos, tóricos, cosméticos o soluciones específicas.'
    }
  ];

  getDescripcionClaveSat(codigo: string): string {
    const found = this.clavesProdServ.find(c => c.codigo === codigo);
    return found ? found.descripcion : codigo;
  }

  motivosCancelacionSat = [
    { clave: '01', motivo: 'Comprobante emitido con errores con relación', requiereUuid: 'Sí (Obligatorio)' },
    { clave: '02', motivo: 'Comprobante emitido con errores sin relación', requiereUuid: 'No' },
    { clave: '03', motivo: 'No se llevó a cabo la operación', requiereUuid: 'No' },
    { clave: '04', motivo: 'Operación nominativa relacionada en la factura global', requiereUuid: 'No' }
  ];

  clavesUnidad = [
    { codigo: 'H87', descripcion: 'H87 - Pieza' },
    { codigo: 'E48', descripcion: 'E48 - Unidad de servicio' },
    { codigo: 'ACT', descripcion: 'ACT - Actividad' }
  ];

  constructor() {
    addIcons({
      receiptOutline, addCircleOutline, trashOutline, downloadOutline, 
      closeCircleOutline, searchOutline, refreshOutline, documentTextOutline, 
      checkmarkCircleOutline, alertCircleOutline, eyeOutline, filterOutline,
      personOutline, cardOutline, businessOutline, lockClosedOutline, keyOutline,
      closeOutline, checkmarkCircle, logoWhatsapp, syncOutline,
      'sync-outline': syncOutline,
      'logo-whatsapp': logoWhatsapp,
      'lock-closed-outline': lockClosedOutline,
      'key-outline': keyOutline,
      'receipt-outline': receiptOutline,
      'document-text-outline': documentTextOutline,
      'add-circle-outline': addCircleOutline,
      'trash-outline': trashOutline,
      'download-outline': downloadOutline,
      'close-circle-outline': closeCircleOutline,
      'search-outline': searchOutline,
      'refresh-outline': refreshOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'alert-circle-outline': alertCircleOutline,
      'eye-outline': eyeOutline,
      'filter-outline': filterOutline,
      'person-outline': personOutline,
      'card-outline': cardOutline,
      'business-outline': businessOutline
    });
  }

  ngOnInit() {
    this.puedeGestionarClavesSat = this.authService.tieneRolesPermitidos(['ADMINISTRADOR', 'CONTADOR']);
    this.inicializarFormulario();
    this.cargarOrdenesDisponibles();
    this.cargarHistorialFacturas();
  }

  cargarProductosSat() {
    if (!this.puedeGestionarClavesSat) return;
    this.cargandoProductosSat = true;
    this.facturacionService.obtenerProductosSat(this.busquedaSat).subscribe({
      next: (res) => {
        this.productosSat = res?.datos || [];
        this.cargandoProductosSat = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargandoProductosSat = false;
        this.cdr.detectChanges();
      }
    });
  }

  guardarClaveSatProducto(prod: any) {
    if (!prod?.id_articulo || !prod?.clave_prod_serv) return;
    this.guardandoSatId = prod.id_articulo;
    this.facturacionService.actualizarClaveSatProducto(prod.id_articulo, prod.clave_prod_serv).subscribe({
      next: (res) => {
        this.guardandoSatId = null;
        if (!res?.exito) {
          alert(res?.mensaje || 'No se pudo actualizar la clave SAT.');
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoSatId = null;
        alert(err.error?.mensaje || 'Error al guardar la clave SAT.');
        this.cdr.detectChanges();
      }
    });
  }

  get regimenesCompatibles() {
    const rfc = String(this.facturaForm?.get('rfc')?.value || '').trim().toUpperCase();
    if (rfc.length === 12) {
      return this.regimenesFiscales.filter(r => r.persona === 'M' || r.persona === 'AMBOS');
    }
    if (rfc.length === 13) {
      return this.regimenesFiscales.filter(r => r.persona === 'F' || r.persona === 'AMBOS');
    }
    return this.regimenesFiscales;
  }

  get usosCFDICompatibles() {
    const regimen = String(this.facturaForm?.get('regimen_fiscal')?.value || '').trim();
    const rfc = String(this.facturaForm?.get('rfc')?.value || '').trim().toUpperCase();
    const esMoral = rfc.length === 12;

    return this.usosCFDI.filter(u => {
      if (esMoral && u.persona === 'F') return false;
      if (regimen && !u.regimenes.includes(regimen)) return false;
      return true;
    });
  }

  private sincronizarUsoCfdiConRegimen() {
    const compatibles = this.usosCFDICompatibles;
    const usoActual = this.facturaForm.get('uso_cfdi')?.value;
    if (compatibles.length > 0 && !compatibles.some(u => u.codigo === usoActual)) {
      const regimen = this.facturaForm.get('regimen_fiscal')?.value;
      const preferido = regimen === '616' ? 'S01' : (compatibles.find(u => u.codigo === 'G03')?.codigo || compatibles[0].codigo);
      this.facturaForm.patchValue({ uso_cfdi: preferido }, { emitEvent: false });
    }
  }

  inicializarFormulario() {
    this.facturaForm = this.fb.group({
      rfc: ['XAXX010101000', [Validators.required, Validators.pattern(/^([A-ZÑ&]{3,4}) ?(?:\d{2})(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?:[A-Z\d]{3})?$/i)]],
      razon_social: ['PUBLICO EN GENERAL', [Validators.required]],
      regimen_fiscal: ['616', [Validators.required]],
      cp: ['20000', [Validators.required, Validators.pattern(/^\d{5}$/)]],
      email: ['', [Validators.email]],
      domicilio: [''],
      uso_cfdi: ['S01', [Validators.required]],
      metodo_pago: ['PUE', [Validators.required]],
      forma_pago: ['01', [Validators.required]],
      serie: ['FAC', [Validators.required]],
      moneda: ['MXN', [Validators.required]]
    });

    this.facturaForm.get('regimen_fiscal')?.valueChanges.subscribe(() => {
      this.sincronizarUsoCfdiConRegimen();
    });

    this.facturaForm.get('rfc')?.valueChanges.subscribe((nuevoRfc) => {
      const rfcClean = String(nuevoRfc || '').trim().toUpperCase();
      const regs = this.regimenesCompatibles;
      const regActual = this.facturaForm.get('regimen_fiscal')?.value;
      if (rfcClean === 'XAXX010101000') {
        this.facturaForm.patchValue({ regimen_fiscal: '616' }, { emitEvent: false });
      } else if (regs.length > 0 && !regs.some(r => r.codigo === regActual)) {
        const defaultReg = rfcClean.length === 12 ? '601' : '612';
        this.facturaForm.patchValue({ regimen_fiscal: defaultReg }, { emitEvent: false });
      }
      this.sincronizarUsoCfdiConRegimen();
    });
  }

  // Carga de Órdenes
  cargarOrdenesDisponibles(busquedaParam?: any) {
    let term = '';
    if (typeof busquedaParam === 'string') {
      term = busquedaParam;
    } else if (busquedaParam?.detail?.value !== undefined) {
      term = String(busquedaParam.detail.value);
    } else if (busquedaParam?.target?.value !== undefined) {
      term = String(busquedaParam.target.value);
    } else if (typeof this.busquedaOrden === 'string') {
      term = this.busquedaOrden;
    }

    this.cargandoOrdenes = true;
    this.facturacionService.obtenerOrdenesDisponibles(term.trim()).subscribe({
      next: (res) => {
        if (res && res.exito) {
          this.ordenesDisponibles = (res.datos || []).filter((o: any) => !String(o.folio_orden || o.folio || '').toUpperCase().startsWith('RX-'));
        }
        this.cargandoOrdenes = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar órdenes:', err);
        this.cargandoOrdenes = false;
        this.cdr.detectChanges();
      }
    });
  }

  toggleFolioSelection(folio: string) {
    const idx = this.selectedFolios.indexOf(folio);
    if (idx > -1) {
      this.selectedFolios.splice(idx, 1);
    } else {
      this.selectedFolios.push(folio);
    }
    this.actualizarDetallesSegunOrdenes();
  }

  esFolioSeleccionado(folio: string): boolean {
    return this.selectedFolios.includes(folio);
  }

  /**
   * Consulta el detalle consolidado de todos los folios seleccionados y precarga
   * el formulario fiscal del receptor (RFC, razón social, CP y régimen sugerido)
   * junto con los conceptos facturables.
   */
  actualizarDetallesSegunOrdenes() {
    if (this.selectedFolios.length === 0) {
      this.conceptos = [];
      this.recalcularTotales();
      return;
    }

    this.facturacionService.obtenerDetallesOrdenes(this.selectedFolios).subscribe({
      next: (res) => {
        if (res.exito && res.datos) {
          const { cliente, conceptos } = res.datos;
          if (cliente) {
            const rfcClean = String(cliente.rfc || 'XAXX010101000').trim().toUpperCase();
            const defaultRegimen = rfcClean === 'XAXX010101000'
              ? '616'
              : (rfcClean.length === 12 ? '601' : '612');
            this.facturaForm.patchValue({
              rfc: rfcClean,
              razon_social: String(cliente.nombre || 'PUBLICO EN GENERAL').trim().toUpperCase(),
              cp: cliente.cp || '20000',
              email: cliente.email || '',
              domicilio: cliente.domicilio || '',
              regimen_fiscal: cliente.regimen_fiscal || defaultRegimen
            });
            this.sincronizarUsoCfdiConRegimen();
          }
          this.conceptos = conceptos || [];
          this.recalcularTotales();
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al obtener detalles de órdenes:', err);
        this.cdr.detectChanges();
      }
    });
  }

  // Conceptos y Artículos Falsos / Personalizados
  agregarConceptoFalso() {
    const nuevoConcepto: ConceptoFactura = {
      id_articulo: `CUSTOM-${Date.now().toString().slice(-4)}`,
      noIdentificacion: `ART-AJS-${this.conceptos.length + 1}`,
      descripcion: `Artículo / Servicio Personalizado ${this.conceptos.length + 1}`,
      cantidad: 1,
      valorUnitario: 431.03, // Subtotal con IVA de $500 aprox
      precioPublico: 500.00,
      claveProdServ: '42142901',
      claveUnidad: 'H87',
      descuento: 0,
      objImp: '02'
    };
    this.conceptos.push(nuevoConcepto);
    this.permitirEdicionConceptos = true;
    this.recalcularTotales();
  }

  eliminarConcepto(index: number) {
    this.conceptos.splice(index, 1);
    this.recalcularTotales();
  }

  actualizarConceptoPrecioPublico(index: number, precioConIva: number) {
    const c = this.conceptos[index];
    c.precioPublico = precioConIva;
    c.valorUnitario = parseFloat((precioConIva / 1.16).toFixed(4));
    this.recalcularTotales();
  }

  /**
   * Recalcula subtotal, descuentos acumulados, IVA trasladado (16%) y total neto
   * a partir de la lista actual de conceptos de la factura.
   */
  recalcularTotales() {
    let subtotal = 0;
    let descuento = 0;

    for (let c of this.conceptos) {
      const cant = c.cantidad || 1;
      const valU = c.valorUnitario || 0;
      const desc = c.descuento || 0;
      subtotal += (cant * valU);
      descuento += desc;
    }

    this.subtotalCalculado = parseFloat(subtotal.toFixed(2));
    this.descuentoCalculado = parseFloat(descuento.toFixed(2));
    this.ivaCalculado = parseFloat(((this.subtotalCalculado - this.descuentoCalculado) * 0.16).toFixed(2));
    this.totalCalculado = parseFloat((this.subtotalCalculado - this.descuentoCalculado + this.ivaCalculado).toFixed(2));
    this.cdr.detectChanges();
  }

  /**
   * Valida el formulario fiscal y envía la solicitud de timbrado CFDI 4.0 al backend,
   * mostrando el modal de éxito con UUID/PDF y actualizando el historial de facturas.
   */
  generarFactura() {
    if (this.facturaForm.invalid) {
      this.facturaForm.markAllAsTouched();
      alert('Por favor completa los campos requeridos del formulario fiscal.');
      return;
    }

    if (this.conceptos.length === 0) {
      alert('Debes agregar o seleccionar al menos un concepto para generar la factura.');
      return;
    }

    this.cargandoTimbrado = true;
    this.cdr.detectChanges();

    const formVals = this.facturaForm.value;

    const payload = {
      folios_orden: this.selectedFolios,
      folio_orden: this.selectedFolios[0] || undefined,
      uso_cfdi: formVals.uso_cfdi,
      regimen_fiscal: formVals.regimen_fiscal,
      metodo_pago: formVals.metodo_pago,
      forma_pago: formVals.forma_pago,
      serie: formVals.serie,
      cliente_custom: {
        nombre: formVals.razon_social.trim().toUpperCase(),
        razon_social: formVals.razon_social.trim().toUpperCase(),
        rfc: formVals.rfc.toUpperCase().trim(),
        cp: formVals.cp,
        email: formVals.email,
        domicilio: formVals.domicilio,
        regimen_fiscal: formVals.regimen_fiscal
      },
      conceptos_custom: this.conceptos
    };

    this.facturacionService.generarFactura(payload).subscribe({
      next: (res) => {
        this.cargandoTimbrado = false;
        if (res && res.exito) {
          this.facturaExitoData = res.datos;
          this.mostrarModalExito = true;
          // Reset parcial
          this.selectedFolios = [];
          this.conceptos = [];
          this.recalcularTotales();
          try {
            this.cargarHistorialFacturas();
          } catch (e) {
            console.warn('Aviso al refrescar historial:', e);
          }
        } else {
          alert(`Error al generar factura: ${res?.mensaje || 'Respuesta no válida'}`);
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoTimbrado = false;
        console.error('Error al timbrar:', err);
        const detalle = err.error?.detalle ? `\n${err.error.detalle}` : '';
        alert(`Error al procesar la factura: ${err.error?.mensaje || err.message}${detalle}`);
        this.cdr.detectChanges();
      }
    });
  }

  cerrarModalExito() {
    this.mostrarModalExito = false;
    this.facturaExitoData = null;
    this.cdr.detectChanges();
  }

  descargarXMLFactura(numFactura: string) {
    this.facturacionService.descargarXML(numFactura);
  }

  descargarPDFFactura(numFactura: string) {
    this.facturacionService.descargarPDF(numFactura);
  }

  enviarFacturaWhatsApp(facturaObj?: any) {
    const f = facturaObj || this.facturaExitoData;
    if (!f) return;

    const rawTel = f.celular || f.telefono || this.facturaForm.value.celular || this.facturaForm.value.telefono;
    const email = f.email || this.facturaForm.value.email;

    if ((!rawTel || !String(rawTel).trim()) && (!email || !String(email).trim())) {
      alert('⚠️ Sin medios de contacto registrados: El receptor de la factura no tiene registrado ningún número de teléfono celular ni correo electrónico.');
      return;
    }

    if (!rawTel || !String(rawTel).trim()) {
      alert(`⚠️ El receptor no cuenta con teléfono celular para WhatsApp registrado. (Su correo registrado es: ${email})`);
      return;
    }

    const numLimpio = String(rawTel).replace(/\D/g, '');
    if (!numLimpio) {
      alert('⚠️ El número de teléfono registrado no es válido.');
      return;
    }

    const numFinal = numLimpio.length === 10 ? `52${numLimpio}` : numLimpio;
    const clienteNombre = f.cliente || f.razon_social || this.facturaForm.value.razon_social || 'Cliente';
    const numFactura = f.num_factura || f.folio_factura;
    const uuid = f.uuid || 'N/A';
    const total = Number(f.total || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 });

    const mensaje = `¡Hola ${clienteNombre}! 👓\n\n` +
      `Te compartimos los datos de tu comprobante fiscal de *Óptica HL*:\n` +
      `🧾 *Factura:* ${numFactura}\n` +
      `🔑 *UUID (SAT):* ${uuid}\n` +
      `💰 *Total:* $${total}\n\n` +
      `¡Gracias por tu preferencia!`;

    const url = `https://api.whatsapp.com/send?phone=${numFinal}&text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
  }

  // Historial y Consultas
  cargarHistorialFacturas() {
    this.cargandoHistorial = true;
    const filtros = {
      busqueda: this.busquedaHistorial,
      fecha_inicio: this.filtroFechaInicio,
      fecha_fin: this.filtroFechaFin,
      estatus: this.filtroEstatus
    };

    this.facturacionService.obtenerFacturas(filtros).subscribe({
      next: (res) => {
        this.cargandoHistorial = false;
        if (res && res.exito) {
          this.facturasList = res.datos || [];
          this.calcularKPIs();
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoHistorial = false;
        console.error('Error al obtener historial:', err);
        this.cdr.detectChanges();
      }
    });
  }

  calcularKPIs() {
    let montoTotal = 0;
    let countVigentes = 0;
    let countCanceladas = 0;

    for (let f of this.facturasList) {
      if (f.estatus === 'VIGENTE' || f.estatus_sat === 'VIGENTE') {
        montoTotal += parseFloat(f.total) || 0;
        countVigentes++;
      } else {
        countCanceladas++;
      }
    }

    this.kpiTotalMonto = parseFloat(montoTotal.toFixed(2));
    this.kpiTotalVigentes = countVigentes;
    this.kpiTotalCanceladas = countCanceladas;
  }

  // Cancelación SAT
  abrirModalCancelar(factura: any) {
    this.facturaACancelar = factura;
    this.motivoCancelacion = '02';
    this.uuidSustitucion = '';
    this.mostrarModalCancelar = true;
    this.cdr.detectChanges();
  }

  cerrarModalCancelar() {
    this.mostrarModalCancelar = false;
    this.facturaACancelar = null;
    this.cdr.detectChanges();
  }

  confirmarCancelacion() {
    if (!this.facturaACancelar) return;
    if (this.motivoCancelacion === '01' && !this.uuidSustitucion.trim()) {
      alert('El motivo 01 requiere especificar el UUID de la factura que la sustituye.');
      return;
    }

    this.cancelandoFactura = true;
    this.cdr.detectChanges();

    this.facturacionService.cancelarFactura(
      this.facturaACancelar.num_factura, 
      this.motivoCancelacion, 
      this.uuidSustitucion
    ).subscribe({
      next: (res) => {
        this.cancelandoFactura = false;
        if (res && res.exito) {
          alert(res.mensaje || `Factura ${this.facturaACancelar.num_factura} cancelada correctamente.`);
          this.cerrarModalCancelar();
          this.cargarHistorialFacturas();
        } else {
          const det = res?.detalle ? `\n${res.detalle}` : '';
          alert(`Error al cancelar: ${res?.mensaje || 'Error al cancelar'}${det}`);
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cancelandoFactura = false;
        console.error('Error al cancelar factura:', err);
        const det = err.error?.detalle ? `\n${err.error.detalle}` : '';
        alert(`Error al procesar la cancelación: ${err.error?.mensaje || err.message}${det}`);
        this.cdr.detectChanges();
      }
    });
  }

  sincronizarFacteLote() {
    this.sincronizandoFacte = true;
    this.cdr.detectChanges();
    this.facturacionService.sincronizarEstatusLote().subscribe({
      next: (res) => {
        this.sincronizandoFacte = false;
        alert(res?.mensaje || 'Estatus sincronizado con FACTE.');
        this.cargarHistorialFacturas();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.sincronizandoFacte = false;
        alert(`Error al sincronizar con FACTE: ${err.error?.mensaje || err.message}`);
        this.cdr.detectChanges();
      }
    });
  }

  sincronizarFacturaIndividual(f: any) {
    if (!f?.num_factura) return;
    this.sincronizandoFacturaId = f.num_factura;
    this.cdr.detectChanges();
    this.facturacionService.sincronizarEstatusFactura(f.num_factura).subscribe({
      next: (res) => {
        this.sincronizandoFacturaId = null;
        alert(res?.mensaje || 'Estatus actualizado desde FACTE.');
        this.cargarHistorialFacturas();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.sincronizandoFacturaId = null;
        alert(`Error al consultar FACTE: ${err.error?.mensaje || err.message}`);
        this.cdr.detectChanges();
      }
    });
  }

  descargarReporteFacturacionPdf() {
    if (!this.facturasList || this.facturasList.length === 0) {
      alert('No hay facturas listadas para exportar.');
      return;
    }
    const info = `Estatus: ${this.filtroEstatus}${this.filtroFechaInicio ? ' | Desde ' + this.filtroFechaInicio : ''}${this.filtroFechaFin ? ' Hasta ' + this.filtroFechaFin : ''}`;
    this.docsPdf.descargarReporteFacturacionPDF(
      this.facturasList,
      { totalMonto: this.kpiTotalMonto, vigentes: this.kpiTotalVigentes, canceladas: this.kpiTotalCanceladas },
      info
    );
  }

  descargarReporteFacturacionCsv() {
    if (!this.facturasList || this.facturasList.length === 0) {
      alert('No hay facturas listadas para exportar.');
      return;
    }
    this.docsPdf.descargarReporteFacturacionCSV(this.facturasList);
  }
}
