// ─── Enums ────────────────────────────────────────────────────────────────────
export type QuotationStatus =
  | 'DRAFT'
  | 'SENT'
  | 'APPROVED'
  | 'REJECTED'
  | 'INVOICED'
  | 'EXPIRED'

// ─── Status config ────────────────────────────────────────────────────────────
export const STATUS_CONFIG: Record<QuotationStatus, { label: string; classes: string }> = {
  DRAFT:    { label: 'Borrador',  classes: 'bg-edge-subtle border-edge text-ink-tertiary' },
  SENT:     { label: 'Enviada',   classes: 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400' },
  APPROVED: { label: 'Aprobada',  classes: 'bg-green-500/10 border-green-500/20 text-green-600 dark:text-green-400' },
  REJECTED: { label: 'Rechazada', classes: 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400' },
  INVOICED: { label: 'Facturada', classes: 'bg-purple-500/10 border-purple-500/20 text-purple-600 dark:text-purple-400' },
  EXPIRED:  { label: 'Vencida',   classes: 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400' },
}

// ─── Item ─────────────────────────────────────────────────────────────────────
export interface QuotationItemTax {
  codigo:           string
  codigoPorcentaje: string
  tarifa:           string
  baseImponible:    number
  valor:            number
}

export interface QuotationItem {
  codigoPrincipal?:   string
  descripcion:        string
  detallesAdicionales?: string
  cantidad:           number
  precioUnitario:     number
  descuento:          number
  impuestos:          QuotationItemTax[]
  productId?: string   
  stock?: number
  /** Costo promedio (o de referencia) del producto: solo para avisar si se vende por debajo. No se envía al backend. */
  cost?: number | null

}

// ─── Payment term ─────────────────────────────────────────────────────────────
export interface QuotationPaymentTerm {
  medio:        string
  valor:        number
  plazo?:       string
  unidad_tiempo?: string
}

// ─── Additional info ──────────────────────────────────────────────────────────
export interface QuotationAdditionalInfo {
  label: string
  value: string
}

// ─── Quotation ────────────────────────────────────────────────────────────────
export interface Quotation {
  id:             string
  tenant_id:      string
  branch_id:      string
  customer_id:    string | null
  number:         string
  status:         QuotationStatus

  // Comprador
  buyer_id_type:        string | null
  buyer_id:             string | null
  buyer_name:           string | null
  buyer_email:          string | null
  buyer_address:        string | null
  buyer_phone:          string | null
  buyer_city:           string | null
  buyer_address_branch: string | null

  // Condiciones comerciales
  issue_date:   string | null
  due_date:     string | null
  credit_days:  number | null
  seller:       string | null

  // Items y totales
  items:          QuotationItem[]
  subtotal:       string
  discount_total: string
  tax_total:      string
  total:          string

  // Formas de pago
  payment_terms:  QuotationPaymentTerm[] | null
  payment_method: string | null

  // Extras
  notes:           string | null
  valid_until:     string | null
  additional_info: QuotationAdditionalInfo[] | null

  // Trazabilidad
  invoice_id:         string | null
  invoice_access_key: string | null
  created_by:         string | null
  created_at:         string
  updated_at:         string

  customer?: {
    id:             string
    name:           string
    identification: string
    phone?:         string | null
    email?:         string | null
    address?:       string | null
    addresses?:     Array<{ label: string; address: string; is_default?: boolean }> | null
  } | null
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export interface PaginatedQuotations {
  data: Quotation[]
  pagination: {
    page:       number
    limit:      number
    total:      number
    totalPages: number
  }
}

// ─── Form state ───────────────────────────────────────────────────────────────
export interface QuotationFormItem extends QuotationItem {
  _id:     string
  /** codigoPorcentaje SRI del IVA (tabla 17): '4' = 15 %, '5' = 5 %, '0' = 0 %, '6' = no objeto, '7' = exento, etc. */
  iva_code: string
}

export interface QuotationTotals {
  subtotal:       number
  discount_total: number
  tax_total:      number
  total:          number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
export function num(v: any): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string') return parseFloat(v) || 0
  return 0
}

export function fmtMoney(n: number | string): string {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(num(n))
}

export function fmtDate(d: string): string {
  // Las fechas sin hora llegan como medianoche UTC ('2026-12-19T00:00:00.000Z'); en Guayaquil (UTC-5)
  // new Date() las mostraba un día antes. Si es medianoche UTC exacta, se formatea sin zona horaria.
  const dateOnly = /^(\d{4}-\d{2}-\d{2})(T00:00:00(\.0+)?Z)?$/.exec(d || '')
  const dt = dateOnly ? new Date(`${dateOnly[1]}T12:00:00`) : new Date(d)
  return dt.toLocaleDateString('es-EC', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

/** Calcula totales con 4 decimales internamente */
export function calcTotals(items: QuotationFormItem[]): QuotationTotals {
  let subtotal       = 0
  let discount_total = 0
  let tax_total      = 0

  for (const item of items) {
    const base = round4(item.cantidad * item.precioUnitario)
    const disc = round4(item.descuento)
    const net  = round4(base - disc)
    subtotal       += net
    discount_total += disc
    tax_total      += item.impuestos.reduce((s, t) => s + t.valor, 0)
  }

  return {
    subtotal:       round4(subtotal),
    discount_total: round4(discount_total),
    tax_total:      round4(tax_total),
    total:          round4(subtotal + tax_total),
  }
}

// ─── Catálogo de IVA (SRI, tabla de tarifas) ──────────────────────────────────
export interface IvaOption { code: string; rate: number; label: string; name: string }

/**
 * Tarifas de IVA vigentes para emitir. `code` es el codigoPorcentaje del XML.
 * No se ofrecen 12 % (código 2) ni 14 % (código 3): ya no están vigentes. Si hiciera falta
 * reabrirlos, basta agregarlos aquí (el PDF y el backend ya los soportan).
 */
export const IVA_OPTIONS: IvaOption[] = [
  { code: '4',  rate: 15, label: '15%',        name: '15 %' },
  { code: '10', rate: 13, label: '13%',        name: '13 %' },
  { code: '8',  rate: 8,  label: '8% turismo', name: '8 % (turismo)' },
  { code: '5',  rate: 5,  label: '5%',         name: '5 %' },
  { code: '0',  rate: 0,  label: '0%',         name: '0 %' },
  { code: '6',  rate: 0,  label: 'No objeto',  name: 'No objeto de IVA' },
  { code: '7',  rate: 0,  label: 'Exento',     name: 'Exento de IVA' },
]
/** Cotizaciones antiguas pueden traer 12 % / 14 %. */
const IVA_LEGACY: Record<string, { rate: number; name: string }> = {
  '2': { rate: 12, name: '12 %' },
  '3': { rate: 14, name: '14 %' },
}

export function ivaRate(code: string): number {
  return IVA_OPTIONS.find(o => o.code === code)?.rate ?? IVA_LEGACY[code]?.rate ?? 0
}
export function ivaName(code: string): string {
  return IVA_OPTIONS.find(o => o.code === code)?.name ?? IVA_LEGACY[code]?.name ?? `IVA (cód. ${code})`
}

/** Construye el array de impuestos para un item */
export function buildItemTaxes(baseImponible: number, iva_code: string): QuotationItemTax[] {
  const base  = round4(baseImponible)
  const rate  = ivaRate(iva_code)
  return [{
    codigo: '2',
    codigoPorcentaje: iva_code,
    tarifa: String(rate),
    baseImponible: base,
    valor: round4(base * rate / 100),
  }]
}

export interface TaxGroup { code: string; name: string; rate: number; base: number; valor: number }

/** Agrupa el IVA de los ítems por codigoPorcentaje (base imponible y valor). */
export function taxBreakdown(items: { impuestos?: QuotationItemTax[] }[]): TaxGroup[] {
  const map = new Map<string, TaxGroup>()
  for (const it of items) {
    for (const t of it.impuestos ?? []) {
      if (String(t.codigo) !== '2') continue
      const code = String(t.codigoPorcentaje)
      const g = map.get(code) ?? { code, name: ivaName(code), rate: ivaRate(code), base: 0, valor: 0 }
      g.base  = round4(g.base  + Number(t.baseImponible || 0))
      g.valor = round4(g.valor + Number(t.valor || 0))
      map.set(code, g)
    }
  }
  return [...map.values()]
}

/** Redondeo a 4 decimales para cálculos internos */
export function round4(n: number): number {
  return Math.round(n * 10000) / 10000
}

/** ID único para filas del formulario */
export function uid(): string {
  return Math.random().toString(36).slice(2, 9)
}

export const EMPTY_ITEM = (): QuotationFormItem => ({
  _id:              uid(),
  codigoPrincipal:  '',
  descripcion:      '',
  detallesAdicionales: '',
  cantidad:         1,
  precioUnitario:   0,
  descuento:        0,
  iva_code:         '4',
  impuestos:        [],
})

export const PAYMENT_METHODS: { value: string; label: string }[] = [
  // Códigos y nombres de la tabla de formas de pago del SRI. Transferencia y cheque
  // no tienen código propio: van en el 20. Una venta a crédito usa la forma de pago
  // real más el plazo (Plazo / Tiempo), no un código aparte.
  { value: '01', label: 'Sin utilización del sistema financiero (efectivo)' },
  { value: '20', label: 'Otros con utilización del sistema financiero (transferencia, cheque)' },
  { value: '16', label: 'Tarjeta de débito' },
  { value: '19', label: 'Tarjeta de crédito' },
  { value: '18', label: 'Tarjeta de prepago' },
  { value: '17', label: 'Dinero electrónico' },
  { value: '15', label: 'Compensación de deudas' },
  { value: '21', label: 'Endoso de títulos' },
]

export const ID_TYPES: { value: string; label: string }[] = [
  { value: '04', label: 'RUC' },
  { value: '05', label: 'Cédula' },
  { value: '07', label: 'Consumidor Final' },
  { value: '06', label: 'Pasaporte' },
]

export const TIME_UNITS: { value: string; label: string }[] = [
  { value: 'dias',  label: 'Días' },
  { value: 'meses', label: 'Meses' },
]
