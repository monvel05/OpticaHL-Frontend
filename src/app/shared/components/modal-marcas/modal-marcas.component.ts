import { Component, OnInit, Input, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
  IonContent, IonSearchbar, IonCard, IonCardHeader, IonCardTitle,
  IonCardContent, IonBadge, IonInput,
  IonSelect, IonSelectOption, IonTextarea, IonSpinner, ModalController,
  AlertController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  closeOutline, addOutline, searchOutline, pricetagOutline,
  businessOutline, createOutline, trashOutline, checkmarkCircleOutline,
  cubeOutline, refreshOutline, diceOutline, downloadOutline
} from 'ionicons/icons';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MarcaService, Marca } from 'src/app/core/services/marca.service';
import { ProveedoresService, Proveedor } from 'src/app/core/services/proveedores.service';
import { AuthService } from 'src/app/core/services/auth.service';

@Component({
  selector: 'app-modal-marcas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
    IonContent, IonSearchbar, IonCard, IonCardHeader, IonCardTitle,
    IonCardContent, IonBadge, IonInput,
    IonSelect, IonSelectOption, IonTextarea, IonSpinner
  ],
  templateUrl: './modal-marcas.component.html',
  styleUrls: ['./modal-marcas.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ModalMarcasComponent implements OnInit {
  @Input() modoSeleccion: boolean = false;

  private modalCtrl = inject(ModalController);
  private marcaService = inject(MarcaService);
  private proveedoresService = inject(ProveedoresService);
  private authService = inject(AuthService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  public puedeGestionar: boolean = false;
  public marcas: Marca[] = [];
  public proveedores: Proveedor[] = [];
  public cargando: boolean = false;
  public busqueda: string = '';
  public mostrandoFormulario: boolean = false;

  // Formulario de Marca (creación/edición)
  public marcaEditando: Marca | null = null;
  public formMarca = {
    nombre: '',
    prefijo_codigo: '',
    id_proveedor: null as number | null,
    descripcion: ''
  };

  constructor() {
    addIcons({
      closeOutline, addOutline, searchOutline, pricetagOutline,
      businessOutline, createOutline, trashOutline, checkmarkCircleOutline,
      cubeOutline, refreshOutline, diceOutline, downloadOutline
    });
  }

  ngOnInit() {
    this.puedeGestionar = this.authService.tieneRolesPermitidos(['ADMINISTRADOR', 'INVENTARIO']);
    this.cargarDatos();
  }

  cargarDatos() {
    this.cargando = true;
    this.cdr.markForCheck();

    // Cargar proveedores para el selector
    this.proveedoresService.getProveedores().subscribe({
      next: (provs) => {
        this.proveedores = provs || [];
        this.cdr.markForCheck();
      },
      error: () => {}
    });

    // Cargar marcas
    this.marcaService.obtenerMarcas({ busqueda: this.busqueda, activo: 'true' }).subscribe({
      next: (marcas) => {
        this.marcas = marcas || [];
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.cargando = false;
        this.mostrarToast('Error al consultar marcas', 'danger');
        this.cdr.markForCheck();
      }
    });
  }

  onBuscarChange() {
    this.cargarDatos();
  }

  abrirCrear() {
    this.marcaEditando = null;
    this.formMarca = {
      nombre: '',
      prefijo_codigo: '',
      id_proveedor: this.proveedores.length > 0 ? (this.proveedores[0].id_proveedor || null) : null,
      descripcion: ''
    };
    this.mostrandoFormulario = true;
    this.cdr.markForCheck();
  }

  abrirEditar(m: Marca) {
    this.marcaEditando = m;
    this.formMarca = {
      nombre: m.nombre,
      prefijo_codigo: m.prefijo_codigo || '',
      id_proveedor: m.id_proveedor || null,
      descripcion: m.descripcion || ''
    };
    this.mostrandoFormulario = true;
    this.cdr.markForCheck();
  }

  generarPrefijoAleatorio() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let res = '';
    for (let i = 0; i < 3; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    this.formMarca.prefijo_codigo = res;
    this.cdr.markForCheck();
  }

  onNombreMarcaChange() {
    if (!this.marcaEditando && !this.formMarca.prefijo_codigo) {
      const limpio = (this.formMarca.nombre || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (limpio.length >= 3) {
        this.formMarca.prefijo_codigo = limpio.slice(0, 3);
      }
    }
  }

  cancelarFormulario() {
    this.mostrandoFormulario = false;
    this.marcaEditando = null;
    this.cdr.markForCheck();
  }

  seleccionar(m: Marca) {
    this.modalCtrl.dismiss({ marca: m }, 'confirm');
  }

  guardarMarca() {
    if (!this.formMarca.nombre || !this.formMarca.nombre.trim()) {
      this.mostrarToast('El nombre de la marca es obligatorio.', 'warning');
      return;
    }

    if (this.marcaEditando) {
      // Actualizar
      this.marcaService.actualizarMarca(this.marcaEditando.id_marca, {
        nombre: this.formMarca.nombre.trim(),
        prefijo_codigo: this.formMarca.prefijo_codigo.trim().toUpperCase(),
        id_proveedor: this.formMarca.id_proveedor,
        descripcion: this.formMarca.descripcion
      }).subscribe({
        next: (resp) => {
          this.mostrarToast('Marca actualizada correctamente.', 'success');
          this.mostrandoFormulario = false;
          this.marcaEditando = null;
          this.cargarDatos();
        },
        error: (err) => this.mostrarToast(err.error?.message || 'Error al actualizar marca.', 'danger')
      });
    } else {
      // Crear nueva
      this.marcaService.crearMarca({
        nombre: this.formMarca.nombre.trim(),
        prefijo_codigo: this.formMarca.prefijo_codigo.trim().toUpperCase(),
        id_proveedor: this.formMarca.id_proveedor,
        descripcion: this.formMarca.descripcion
      }).subscribe({
        next: (resp) => {
          this.mostrarToast(resp.message || 'Marca creada correctamente.', 'success');
          if (this.modoSeleccion && resp.datos) {
            this.modalCtrl.dismiss({ marca: resp.datos }, 'confirm');
          } else {
            this.mostrandoFormulario = false;
            this.cargarDatos();
          }
        },
        error: (err) => this.mostrarToast(err.error?.message || 'Error al crear marca.', 'danger')
      });
    }
  }

  async confirmarEliminar(m: Marca) {
    const alert = await this.alertCtrl.create({
      header: 'Desactivar Marca',
      message: `¿Estás seguro de desactivar la marca "${m.nombre}"? Los artículos existentes conservarán el nombre, pero no aparecerá en nuevas creaciones.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Desactivar',
          role: 'destructive',
          handler: () => {
            this.marcaService.eliminarMarca(m.id_marca).subscribe({
              next: () => {
                this.mostrarToast('Marca desactivada.', 'success');
                this.cargarDatos();
              },
              error: () => this.mostrarToast('Error al desactivar marca.', 'danger')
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

  generarPdfMarcas() {
    if (!this.marcas || this.marcas.length === 0) {
      this.mostrarToast('No hay marcas cargadas para exportar a PDF.', 'warning');
      return;
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const fechaTexto = new Date().toLocaleString('es-MX');

    // Encabezado Hospital de Lentes
    doc.setFillColor(147, 5, 0);
    doc.rect(0, 0, 216, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('HOSPITAL DE LENTES', 14, 11);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('Catálogo Oficial de Marcas, Códigos (3 Letras) y Proveedores', 14, 18);

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(9);
    doc.text(`Generado: ${fechaTexto}`, 14, 34);
    doc.text(`Total de marcas: ${this.marcas.length}${this.busqueda ? ' (Filtro: "' + this.busqueda + '")' : ''}`, 14, 39);

    const filas = this.marcas.map((m, idx) => {
      const provObj = !m.proveedor_nombre && m.id_proveedor
        ? this.proveedores.find((p) => Number(p.id_proveedor) === Number(m.id_proveedor))
        : null;
      const proveedorTexto = m.proveedor_nombre || provObj?.razon_social || provObj?.nombre || 'Sin proveedor asignado';
      const codigoTexto = (m.prefijo_codigo || '---').toUpperCase();

      return [
        String(idx + 1),
        codigoTexto,
        m.nombre || '',
        proveedorTexto,
        String(m.total_articulos ?? 0),
        m.descripcion || ''
      ];
    });

    autoTable(doc, {
      startY: 44,
      head: [['#', 'Código', 'Marca', 'Proveedor', 'Artículos', 'Descripción']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: [147, 5, 0], textColor: 255, fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 46 },
        3: { cellWidth: 48 },
        4: { cellWidth: 18, halign: 'center' },
        5: { cellWidth: 'auto' }
      },
      didDrawPage: (data) => {
        const totalPaginas = (doc as any).internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `Hospital de Lentes • Página ${data.pageNumber} de ${totalPaginas}`,
          14,
          doc.internal.pageSize.height - 10
        );
      }
    });

    doc.save('Catalogo_Marcas_HospitalDeLentes.pdf');
    this.mostrarToast('PDF de marcas descargado correctamente.', 'success');
  }

  async mostrarToast(mensaje: string, color: string) {
    const toast = await this.toastCtrl.create({
      message: mensaje,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }
}
