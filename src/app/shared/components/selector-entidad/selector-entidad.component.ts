import {
  Component,
  Input,
  Output,
  EventEmitter,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  ElementRef,
  HostListener,
  ViewChild,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonItem,
  IonIcon,
  IonList,
  IonLabel,
  IonButton
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  pricetagOutline,
  businessOutline,
  searchOutline,
  chevronDownOutline,
  chevronUpOutline,
  closeCircleOutline,
  checkmarkOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-selector-entidad',
  templateUrl: './selector-entidad.component.html',
  styleUrls: ['./selector-entidad.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    FormsModule,
    IonItem,
    IonIcon,
    IonList,
    IonLabel,
    IonButton
  ]
})
export class SelectorEntidadComponent {
  private elementRef = inject(ElementRef);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('buscadorInput') buscadorInput?: ElementRef<HTMLInputElement>;

  @Input() label: string = 'Seleccionar';
  @Input() icon: string = 'pricetag-outline';
  @Input() placeholder: string = 'Buscar o seleccionar...';
  @Input() opciones: any[] = [];
  @Input() valorSeleccionado: any = null;

  @Output() seleccionado = new EventEmitter<any>();

  abierto: boolean = false;
  terminoBusqueda: string = '';

  constructor() {
    addIcons({
      pricetagOutline,
      businessOutline,
      searchOutline,
      chevronDownOutline,
      chevronUpOutline,
      closeCircleOutline,
      checkmarkOutline
    });
  }

  private normalizar(texto: any): string {
    return String(texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  get opcionActual(): any | null {
    if (this.valorSeleccionado === null || this.valorSeleccionado === undefined || this.valorSeleccionado === '') {
      return null;
    }
    return (this.opciones || []).find(
      (opc) => opc.id === this.valorSeleccionado || String(opc.id) === String(this.valorSeleccionado) || opc.nombre === this.valorSeleccionado
    ) || null;
  }

  get textoMostrar(): string {
    const actual = this.opcionActual;
    if (actual?.nombre) return actual.nombre;
    if (typeof this.valorSeleccionado === 'string' && this.valorSeleccionado.trim()) {
      return this.valorSeleccionado;
    }
    return '';
  }

  get opcionesFiltradas(): any[] {
    const lista = Array.isArray(this.opciones) ? this.opciones : [];
    const q = this.normalizar(this.terminoBusqueda);
    if (!q) return lista;
    return lista.filter((opc) => this.normalizar(opc?.nombre).includes(q));
  }

  toggleDropdown(event?: Event) {
    event?.stopPropagation();
    this.abierto = !this.abierto;
    if (this.abierto) {
      this.terminoBusqueda = '';
      setTimeout(() => {
        this.buscadorInput?.nativeElement?.focus();
      }, 40);
    }
    this.cdr.markForCheck();
  }

  cerrarDropdown() {
    if (this.abierto) {
      this.abierto = false;
      this.terminoBusqueda = '';
      this.cdr.markForCheck();
    }
  }

  seleccionarOpcion(opcion: any, event?: Event) {
    event?.stopPropagation();
    if (!opcion) return;
    this.valorSeleccionado = opcion.id;
    this.abierto = false;
    this.terminoBusqueda = '';
    this.seleccionado.emit(opcion);
    this.cdr.markForCheck();
  }

  esSeleccionada(opcion: any): boolean {
    if (!opcion || this.valorSeleccionado === null || this.valorSeleccionado === undefined) return false;
    return opcion.id === this.valorSeleccionado || String(opcion.id) === String(this.valorSeleccionado);
  }

  onKeydownBusqueda(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cerrarDropdown();
      return;
    }
    if (event.key === 'Enter') {
      const filtradas = this.opcionesFiltradas;
      if (filtradas.length > 0) {
        event.preventDefault();
        this.seleccionarOpcion(filtradas[0]);
      }
    }
  }

  limpiarBusqueda(event?: Event) {
    event?.stopPropagation();
    this.terminoBusqueda = '';
    this.buscadorInput?.nativeElement?.focus();
    this.cdr.markForCheck();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event) {
    if (this.abierto && !this.elementRef.nativeElement.contains(event.target)) {
      this.cerrarDropdown();
    }
  }
}
