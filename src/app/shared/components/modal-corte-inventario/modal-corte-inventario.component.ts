import { Component, OnInit, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
  IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  IonSelect, IonSelectOption, IonInput, IonSpinner, ModalController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, downloadOutline, searchOutline, statsChartOutline } from 'ionicons/icons';
import { jsPDF } from 'jspdf';
import { environment } from '@env';
import { InventarioService } from 'src/app/core/services/inventario.service';
import { MarcaService, Marca } from 'src/app/core/services/marca.service';
import { ProveedoresService, Proveedor } from 'src/app/core/services/proveedores.service';

@Component({
  selector: 'app-modal-corte-inventario',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
    IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    IonSelect, IonSelectOption, IonInput, IonSpinner
  ],
  templateUrl: './modal-corte-inventario.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ModalCorteInventarioComponent implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private http = inject(HttpClient);
  private inventarioService = inject(InventarioService);
  private marcaService = inject(MarcaService);
  private proveedoresService = inject(ProveedoresService);
  private cdr = inject(ChangeDetectorRef);

  public periodo: 'semana' | 'mes' | 'anio' | 'personalizado' = 'mes';
  public fechaInicio: string = '';
  public fechaFin: string = '';
  public idSucursal: string = 'TODAS';
  public marcaFiltro: string = 'TODAS';
  public idProveedorFiltro: string = 'TODAS';

  public sucursales: { id_sucursal: string; nombre: string }[] = [];
  public marcas: Marca[] = [];
  public proveedores: Proveedor[] = [];

  public cargando: boolean = false;
  public resumen: any = null;
  public articulos: any[] = [];

  constructor() {
    addIcons({ closeOutline, downloadOutline, searchOutline, statsChartOutline });
  }

  ngOnInit() {
    this.aplicarPeriodoFechas();

    this.inventarioService.obtenerSucursales().subscribe((sucs) => {
      this.sucursales = sucs || [];
      this.cdr.markForCheck();
    });
    this.marcaService.obtenerMarcas({ activo: 'true' }).subscribe({
      next: (m) => { this.marcas = m || []; this.cdr.markForCheck(); },
      error: () => {}
    });
    this.proveedoresService.getProveedores().subscribe({
      next: (p) => { this.proveedores = p || []; this.cdr.markForCheck(); },
      error: () => {}
    });

    this.generarCorte();
  }

  aplicarPeriodoFechas() {
    const hoy = new Date();
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    const ini = new Date(hoy);
    if (this.periodo === 'semana') {
      ini.setDate(hoy.getDate() - 7);
    } else if (this.periodo === 'anio') {
      ini.setMonth(0, 1);
    } else if (this.periodo === 'mes') {
      ini.setDate(1);
    } else {
      return;
    }
    this.fechaInicio = fmt(ini);
    this.fechaFin = fmt(hoy);
  }

  onPeriodoChange() {
    this.aplicarPeriodoFechas();
    if (this.periodo !== 'personalizado') {
      this.generarCorte();
    }
  }

  generarCorte() {
    this.cargando = true;
    this.cdr.markForCheck();

    let params = new HttpParams()
      .set('periodo', this.periodo)
      .set('id_sucursal', this.idSucursal)
      .set('marca', this.marcaFiltro)
      .set('id_proveedor', this.idProveedorFiltro);

    if (this.fechaInicio) params = params.set('fecha_inicio', this.fechaInicio);
    if (this.fechaFin) params = params.set('fecha_fin', this.fechaFin);

    this.http.get<{ exito: boolean; datos: any }>(`${environment.apiUrl}/reporte/corte-inventario`, { params }).subscribe({
      next: (res) => {
        if (res?.exito && res.datos) {
          this.resumen = res.datos.resumen;
          this.articulos = res.datos.articulos || [];
        }
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: async () => {
        this.cargando = false;
        const t = await this.toastCtrl.create({ message: 'Error al generar corte de inventario.', duration: 2500, color: 'danger' });
        await t.present();
        this.cdr.markForCheck();
      }
    });
  }

  exportarPDF() {
    if (!this.resumen) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' });

    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, 279, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('HOSPITAL DE LENTES — CORTE DE INVENTARIO', 14, 12);
    doc.setFontSize(10);
    doc.setFont('Helvetica', 'normal');
    doc.text(
      `Periodo: ${this.fechaInicio} al ${this.fechaFin}  |  Sucursal: ${this.idSucursal}  |  Marca: ${this.marcaFiltro}  |  Proveedor: ${this.idProveedorFiltro}`,
      14, 20
    );

    // Resumen
    doc.setTextColor(30, 41, 59);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      `Artículos: ${this.resumen.total_articulos}   |   Unidades: ${this.resumen.total_unidades}   |   Valor Costo: $${Number(this.resumen.valor_costo_total || 0).toFixed(2)}   |   Valor Venta: $${Number(this.resumen.valor_venta_total || 0).toFixed(2)}   |   Vendidos en Periodo: ${this.resumen.unidades_vendidas_periodo}`,
      14, 34
    );

    let y = 42;
    const drawHeader = () => {
      doc.setFillColor(30, 58, 138);
      doc.rect(14, y, 251, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('Código', 16, y + 5.5);
      doc.text('Artículo', 44, y + 5.5);
      doc.text('Marca', 115, y + 5.5);
      doc.text('Proveedor', 148, y + 5.5);
      doc.text('Stock', 202, y + 5.5, { align: 'right' });
      doc.text('Costo', 222, y + 5.5, { align: 'right' });
      doc.text('P. Venta', 243, y + 5.5, { align: 'right' });
      doc.text('Vend.', 262, y + 5.5, { align: 'right' });
      y += 12;
      doc.setTextColor(30, 41, 59);
      doc.setFont('Helvetica', 'normal');
    };

    drawHeader();
    this.articulos.forEach((a, idx) => {
      if (y > 195) {
        doc.addPage();
        y = 16;
        drawHeader();
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y - 4, 251, 6.5, 'F');
      }
      doc.text(String(a.codigo || '-').slice(0, 14), 16, y);
      doc.text(String(a.nombre || '').slice(0, 36), 44, y);
      doc.text(String(a.marca || '-').slice(0, 16), 115, y);
      doc.text(String(a.proveedor_nombre || '-').slice(0, 24), 148, y);
      doc.text(String(a.stock_actual || 0), 202, y, { align: 'right' });
      doc.text(`$${Number(a.costo || 0).toFixed(2)}`, 222, y, { align: 'right' });
      doc.text(`$${Number(a.precio_venta || 0).toFixed(2)}`, 243, y, { align: 'right' });
      doc.text(String(a.vendidos_periodo || 0), 262, y, { align: 'right' });
      y += 6.5;
    });

    doc.save(`Corte_Inventario_${this.fechaInicio}_a_${this.fechaFin}.pdf`);
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }
}
