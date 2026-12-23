import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env';

export type ModalidadFinanciera = 'ABSORBIDO_OPTICA' | 'CREDITO_EMPRESA';
export type TipoBeneficioConvenio = 'DESCUENTO_PORCENTAJE' | 'SUBSIDIO_TOPE' | 'CORTESIA_100';
export type FrecuenciaPagoConvenio =
  | 'NO_APLICA'
  | 'SEMANAL'
  | 'QUINCENAL'
  | 'MENSUAL'
  | 'BIMESTRAL'
  | 'TRIMESTRAL'
  | 'SEMESTRAL'
  | 'ANUAL'
  | 'PERSONALIZADO';

export interface ReglaConvenio {
  id_regla?: number;
  tipo_aplicacion: 'CATEGORIA' | 'PRODUCTO';
  categoria?: string | null;
  id_articulo?: number | null;
  articulo_nombre?: string;
  tipo_beneficio: TipoBeneficioConvenio;
  valor_beneficio: number;
}

export interface Convenio {
  id_convenio?: number;
  nombre_empresa: string;
  rfc?: string | null;
  contacto_nombre?: string | null;
  contacto_telefono?: string | null;
  contacto_email?: string | null;
  modalidad_financiera: ModalidadFinanciera;
  tipo_beneficio: TipoBeneficioConvenio;
  valor_beneficio: number;
  frecuencia_pago: FrecuenciaPagoConvenio;
  dias_credito: number;
  limite_usos_cliente: number;
  requiere_num_empleado: boolean | number;
  acumulable_promociones: boolean | number;
  fecha_inicio: string;
  fecha_fin: string;
  estatus?: 'ACTIVO' | 'PAUSADO' | 'TERMINADO';
  estado_actual?: 'VIGENTE' | 'PROGRAMADO' | 'VENCIDO' | 'PAUSADO' | 'TERMINADO';
  fecha_terminacion?: string | null;
  motivo_terminacion?: string | null;
  observaciones?: string | null;
  reglas?: ReglaConvenio[];
  total_ordenes?: number;
  total_beneficio_otorgado?: number;
  total_copago_pacientes?: number;
  saldo_pendiente_empresa?: number;
  total_pagado_empresa?: number;
}

export interface CalculoConvenioResumen {
  subtotal_lista: number;
  monto_beneficio: number;
  monto_copago_paciente: number;
  monto_credito_empresa: number;
  items_calculados: Array<{
    id_articulo: number | string;
    cantidad: number;
    precio_lista_unitario: number;
    subtotal_lista: number;
    monto_beneficio: number;
    monto_copago_paciente: number;
    monto_credito_empresa: number;
    precio_unitario_paciente: number;
  }>;
}

const redondear2 = (n: number): number => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

@Injectable({
  providedIn: 'root'
})
export class ConvenioService {
  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/convenios`;

  obtenerConvenios(): Observable<any> {
    return this.http.get<any>(this.api);
  }

  obtenerConveniosVigentes(): Observable<any> {
    return this.http.get<any>(`${this.api}/vigentes`);
  }

  validarUsoCliente(idConvenio: number, idCliente?: number): Observable<any> {
    const query = idCliente ? `?id_cliente=${encodeURIComponent(String(idCliente))}` : '';
    return this.http.get<any>(`${this.api}/${idConvenio}/validar-uso${query}`);
  }

  obtenerDetalleConvenio(idConvenio: number): Observable<any> {
    return this.http.get<any>(`${this.api}/${idConvenio}/detalle`);
  }

  crearConvenio(data: Partial<Convenio>): Observable<any> {
    return this.http.post<any>(this.api, data);
  }

  actualizarConvenio(idConvenio: number, data: Partial<Convenio>): Observable<any> {
    return this.http.put<any>(`${this.api}/${idConvenio}`, data);
  }

  cambiarEstado(idConvenio: number): Observable<any> {
    return this.http.put<any>(`${this.api}/${idConvenio}/toggle`, {});
  }

  terminarConvenio(idConvenio: number, motivo_terminacion: string): Observable<any> {
    return this.http.post<any>(`${this.api}/${idConvenio}/terminar`, { motivo_terminacion });
  }

  registrarPagoEmpresa(
    idConvenio: number,
    payload: { folios?: string[]; metodo_pago: string; referencia?: string; observaciones?: string }
  ): Observable<any> {
    return this.http.post<any>(`${this.api}/${idConvenio}/pagos-empresa`, payload);
  }

  /**
   * Calcula en el cliente el desglose del convenio con la misma lógica exacta del backend
   * para reflejar en tiempo real precios, copago del paciente y monto a crédito empresa.
   */
  calcularAplicacionLocal(
    convenio: Convenio,
    items: Array<{ id_articulo?: number | string; categoria?: string; cantidad: number; precio_base: number }>
  ): CalculoConvenioResumen {
    const modalidad: ModalidadFinanciera = convenio.modalidad_financiera || 'ABSORBIDO_OPTICA';
    const tipoGeneral: TipoBeneficioConvenio = convenio.tipo_beneficio || 'DESCUENTO_PORCENTAJE';
    const valorGeneral = Math.max(0, Number(convenio.valor_beneficio || 0));
    const listaReglas = Array.isArray(convenio.reglas) ? convenio.reglas : [];

    let subtotalLista = 0;
    let beneficioAcumulado = 0;
    let copagoAcumulado = 0;
    let creditoAcumulado = 0;
    let topeGeneralRestante = tipoGeneral === 'SUBSIDIO_TOPE' ? valorGeneral : 0;

    const itemsCalculados = (items || []).map((raw) => {
      const cantidad = Math.max(1, Number(raw.cantidad || 1));
      const precioBase = Math.max(0, Number(raw.precio_base || 0));
      const subtotalItem = redondear2(precioBase * cantidad);
      subtotalLista = redondear2(subtotalLista + subtotalItem);

      const idArtStr = raw.id_articulo !== undefined && raw.id_articulo !== null ? String(raw.id_articulo) : '';
      const catUpper = String(raw.categoria || '').toUpperCase().trim();

      const reglaProducto = idArtStr
        ? listaReglas.find((r) => r.tipo_aplicacion === 'PRODUCTO' && String(r.id_articulo) === idArtStr)
        : undefined;
      const reglaCategoria = !reglaProducto && catUpper
        ? listaReglas.find((r) => r.tipo_aplicacion === 'CATEGORIA' && String(r.categoria || '').toUpperCase().trim() === catUpper)
        : undefined;

      const reglaAplicada = reglaProducto || reglaCategoria;
      const tipoItem = reglaAplicada ? reglaAplicada.tipo_beneficio : tipoGeneral;
      const valorItem = reglaAplicada ? Math.max(0, Number(reglaAplicada.valor_beneficio || 0)) : valorGeneral;

      let descuentoItem = 0;
      let copagoItem = 0;
      let creditoItem = 0;

      if (tipoItem === 'CORTESIA_100') {
        descuentoItem = subtotalItem;
        creditoItem = modalidad === 'CREDITO_EMPRESA' ? subtotalItem : 0;
        copagoItem = 0;
      } else if (tipoItem === 'SUBSIDIO_TOPE') {
        const topeDisponible = reglaAplicada ? valorItem : topeGeneralRestante;
        const subsidioAplicado = redondear2(Math.min(subtotalItem, Math.max(0, topeDisponible)));
        if (!reglaAplicada) {
          topeGeneralRestante = redondear2(Math.max(0, topeGeneralRestante - subsidioAplicado));
        }
        descuentoItem = subsidioAplicado;
        creditoItem = modalidad === 'CREDITO_EMPRESA' ? subsidioAplicado : 0;
        copagoItem = redondear2(subtotalItem - subsidioAplicado);
      } else {
        const pct = Math.min(100, Math.max(0, valorItem));
        descuentoItem = redondear2(subtotalItem * (pct / 100));
        const neto = redondear2(Math.max(0, subtotalItem - descuentoItem));
        if (modalidad === 'CREDITO_EMPRESA') {
          creditoItem = neto;
          copagoItem = 0;
        } else {
          creditoItem = 0;
          copagoItem = neto;
        }
      }

      beneficioAcumulado = redondear2(beneficioAcumulado + descuentoItem);
      copagoAcumulado = redondear2(copagoAcumulado + copagoItem);
      creditoAcumulado = redondear2(creditoAcumulado + creditoItem);

      return {
        id_articulo: raw.id_articulo ?? '',
        cantidad,
        precio_lista_unitario: precioBase,
        subtotal_lista: subtotalItem,
        monto_beneficio: descuentoItem,
        monto_copago_paciente: copagoItem,
        monto_credito_empresa: creditoItem,
        precio_unitario_paciente: cantidad > 0 ? redondear2(copagoItem / cantidad) : 0
      };
    });

    return {
      subtotal_lista: redondear2(subtotalLista),
      monto_beneficio: redondear2(beneficioAcumulado),
      monto_copago_paciente: redondear2(copagoAcumulado),
      monto_credito_empresa: redondear2(creditoAcumulado),
      items_calculados: itemsCalculados
    };
  }
}
