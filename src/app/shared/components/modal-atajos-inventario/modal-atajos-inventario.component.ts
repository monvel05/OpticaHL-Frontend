import { Component, Input, OnInit, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonIcon,
  IonContent,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  ModalController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, keypadOutline, cubeOutline, createOutline } from 'ionicons/icons';

export interface AtajoItem {
  teclas: string[];
  descripcion: string;
}

@Component({
  selector: 'app-modal-atajos-inventario',
  standalone: true,
  imports: [
    CommonModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel
  ],
  templateUrl: './modal-atajos-inventario.component.html',
  styleUrls: ['./modal-atajos-inventario.component.scss']
})
export class ModalAtajosInventarioComponent implements OnInit {
  @Input() contextoInicial: 'inventario' | 'formulario' = 'inventario';

  private modalCtrl = inject(ModalController);

  seccionActiva: 'inventario' | 'formulario' = 'inventario';

  readonly atajosInventario: AtajoItem[] = [
    { teclas: ['Alt', 'N'], descripcion: 'Crear nuevo artículo (o N fuera de texto)' },
    { teclas: ['Ctrl', 'K'], descripcion: 'Enfocar barra de búsqueda (o / fuera de texto)' },
    { teclas: ['Alt', 'R'], descripcion: 'Sincronizar / recargar inventario (o R)' },
    { teclas: ['Alt', 'A'], descripcion: 'Filtrar / quitar stock crítico (o A)' },
    { teclas: ['Alt', 'H'], descripcion: 'Mostrar u ocultar panel de Herramientas (o H)' },
    { teclas: ['Alt', '1 - 6'], descripcion: 'Cambiar pestaña de categoría (o 1 - 6)' },
    { teclas: ['Alt', 'S'], descripcion: 'Alternar Todas las sucursales / Por sucursal' },
    { teclas: ['Alt', 'T'], descripcion: 'Abrir módulo de Traslados' },
    { teclas: ['Alt', 'M'], descripcion: 'Abrir catálogo de Marcas' },
    { teclas: ['Alt', 'P'], descripcion: 'Abrir catálogo de Proveedores' },
    { teclas: ['Alt', 'C'], descripcion: 'Abrir Corte de Inventario' },
    { teclas: ['?'], descripcion: 'Abrir esta ventana de atajos' }
  ];

  readonly atajosFormulario: AtajoItem[] = [
    { teclas: ['Ctrl', 'S'], descripcion: 'Guardar artículo (también Ctrl + Enter)' },
    { teclas: ['Alt', 'X'], descripcion: 'Ampliar / restaurar al tamaño de la pestaña' },
    { teclas: ['Alt', '1 - 5'], descripcion: 'Cambiar categoría (Armazón, Mica, LC, Acc., Serv.)' },
    { teclas: ['Alt', 'B'], descripcion: 'Enfocar campo Nombre del artículo' },
    { teclas: ['Alt', 'M'], descripcion: 'Abrir gestor / crear nueva Marca' },
    { teclas: ['Alt', 'P'], descripcion: 'Registrar nuevo Proveedor' },
    { teclas: ['Alt', 'V'], descripcion: 'Enfocar Precio de Venta' },
    { teclas: ['Alt', 'K'], descripcion: 'Abrir esta ventana de atajos' },
    { teclas: ['Esc'], descripcion: 'Cerrar formulario (o desplegable abierto)' }
  ];

  constructor() {
    addIcons({ closeOutline, keypadOutline, cubeOutline, createOutline });
  }

  ngOnInit() {
    this.seccionActiva = this.contextoInicial || 'inventario';
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.cerrar();
    }
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }
}
