'use client'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { useState, useEffect } from 'react'
import { LineProductPicker } from '@/app/compras/components/LineProductPicker'
import { useRouter } from 'next/navigation'
import {
  ChevronLeft, Search, Plus, Trash2, Send, CheckCircle2, AlertCircle, RefreshCw
} from 'lucide-react'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://d16rb4jhhui7p6.cloudfront.net/api/v1'

/** Texto legible de los mensajes que devuelve el SRI al rechazar un comprobante. */
function sriMessages(messages: unknown): string {
  if (!Array.isArray(messages)) return ''
  const parts = messages.map((m: any) => {
    if (typeof m === 'string') return m
    const base = m?.mensaje ?? m?.message ?? ''
    const extra = m?.informacionAdicional ?? m?.additionalInfo ?? ''
    return [base, extra].filter(Boolean).join(': ')
  }).filter(Boolean)
  return parts.length ? ' — ' + parts.join(' | ') : ''
}

interface InvoiceOption {
  id: string
  sri_status?: string
  document_type?: string
  sequential: string
  establishment: string
  emission_point: string
  access_key: string
  invoice_data: any
  created_at: string
}

interface Item {
  key: string
  descripcion: string
  cantidad: number
  precioUnitario: number
  descuento: number
  taxRate: number
  productId?: string
  productLabel?: string
}

function getUser(): any {
  try {
    const s = localStorage.getItem('saas_auth')
    if (s) { const p = JSON.parse(s); return p.state?.user ?? p.user ?? p }
    return JSON.parse(localStorage.getItem('user') || '{}')
  } catch { return {} }
}
function getInvoiceLabel(inv: InvoiceOption) {
  return `${inv.establishment}-${inv.emission_point}-${inv.sequential}`
}

export default function NuevoNotaCreditoPage() {
  const router = useRouter()

  // Búsqueda de factura
  const [invoiceSearch, setInvoiceSearch]   = useState('')
  const [invoiceResults, setInvoiceResults] = useState<InvoiceOption[]>([])
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceOption | null>(null)
  const [searching, setSearching]           = useState(false)

  // Formulario
  const [motivo, setMotivo] = useState('')
  const [nota, setNota]     = useState('')
  const [returnToInventory, setReturnToInventory] = useState(false)
  const [items, setItems]   = useState<Item[]>([{
    key: crypto.randomUUID(), descripcion: '', cantidad: 1,
    precioUnitario: 0, descuento: 0, taxRate: 15,
  }])

  // Submit
  const [loading, setLoading]   = useState(false)
  const [result, setResult]     = useState<{ ok: boolean; warn?: boolean; msg: string; seq?: string } | null>(null)
  // Tras un persisted:false NO se debe volver a emitir (el SRI ya procesó el documento)
  const [locked, setLocked] = useState(false)

  const user     = getUser()
  const branchId = user.branchId

  // Buscar facturas autorizadas
 const searchInvoices = async (q: string) => {
  if (!q || q.length < 3) { setInvoiceResults([]); return }
  setSearching(true)
  try {
    const res = await fetch(`${API_URL}/invoices?branchId=${branchId}&page=1&limit=10`, {
      credentials: 'include',
    })
    const data = await res.json()
    const all: InvoiceOption[] = data.data?.data ?? data.data ?? []
    const filtered = all.filter(inv =>
      inv.sri_status === 'AUTORIZADO' &&
      inv.document_type === '01' &&
      (`${inv.establishment}-${inv.emission_point}-${inv.sequential}`.includes(q) ||
       (inv.invoice_data?.razonSocialComprador || '').toLowerCase().includes(q.toLowerCase()))
    ).slice(0, 6)
    setInvoiceResults(filtered)
  } catch {} finally { setSearching(false) }
}

  useEffect(() => {
    const t = setTimeout(() => searchInvoices(invoiceSearch), 400)
    return () => clearTimeout(t)
  }, [invoiceSearch])

  const selectInvoice = (inv: InvoiceOption) => {
    setSelectedInvoice(inv)
    setInvoiceSearch(getInvoiceLabel(inv))
    setInvoiceResults([])
  }

  const addItem = () => setItems(prev => [...prev, {
    key: crypto.randomUUID(), descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0, taxRate: 15,
  }])

  const removeItem = (key: string) => setItems(prev => prev.filter(i => i.key !== key))

  const updateItem = (key: string, field: keyof Item, value: any) =>
    setItems(prev => prev.map(i => i.key === key ? { ...i, [field]: value } : i))

  const subtotal = items.reduce((s, i) => s + (i.cantidad * i.precioUnitario - i.descuento), 0)
  const iva      = items.reduce((s, i) => {
    const base = i.cantidad * i.precioUnitario - i.descuento
    return s + base * (i.taxRate / 100)
  }, 0)
  const total = subtotal + iva

  const submit = async () => {
    if (!selectedInvoice) { setResult({ ok: false, msg: 'Selecciona la factura a modificar' }); return }
    if (!motivo.trim())   { setResult({ ok: false, msg: 'El motivo es obligatorio' }); return }
    if (items.some(i => !i.descripcion.trim() || i.precioUnitario <= 0)) {
      setResult({ ok: false, msg: 'Completa todos los items correctamente' }); return
    }

    setLoading(true); setResult(null)
    try {
      const res = await fetch(`${API_URL}/credit-notes`, {
        method:  'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: selectedInvoice.id,
          motivo:    motivo.trim(),
          items:     items.map(i => ({
            descripcion:    i.descripcion,
            cantidad:       i.cantidad,
            precioUnitario: i.precioUnitario,
            descuento:      i.descuento,
            taxRate:        i.taxRate,
            ...(returnToInventory && i.productId ? { productId: i.productId } : {}),
          })),
          returnToInventory: returnToInventory && items.some(i => i.productId) ? true : undefined,
          nota: nota.trim() || undefined,
        }),
      })
      const data    = await res.json()
      const payload = data.data ?? data
      if (payload.persisted === false) {
        // El SRI procesó la nota pero falló el guardado local: bloquear reintentos
        setLocked(true)
        setResult({
          ok: false, warn: true, seq: payload.sequential,
          msg: payload.warning || 'El SRI procesó la nota pero no pudo guardarse en el sistema. NO la emitas de nuevo.',
        })
      } else if (payload.success) {
        const invWarnings: string[] = payload.inventory?.warnings ?? []
        setResult({
          ok: true,
          msg: '¡Nota de crédito autorizada por el SRI!' +
            (payload.inventory?.returned ? ` Se devolvieron ${payload.inventory.returned} producto(s) al inventario al costo original de la venta.` : '') +
            (invWarnings.length ? ` Revisa: ${invWarnings.join(' ')}` : ''),
          seq: payload.sequential,
        })
        setTimeout(() => router.push('/notas-credito'), invWarnings.length ? 8000 : 2000)
      } else {
        setResult({ ok: false, msg: (payload.error || payload.message || 'Error al emitir') + sriMessages(payload.messages) })
      }
    } catch { setResult({ ok: false, msg: 'Error de conexión. Antes de reintentar revisa el listado: si el servidor alcanzó a enviar la nota al SRI, ya podría estar emitida.' }) }
    finally { setLoading(false) }
  }

  const inputClass = "w-full bg-surface border border-edge rounded-lg px-3 py-2.5 text-sm text-ink-primary placeholder-ink-ghost outline-none focus:border-blue/50 focus:ring-1 focus:ring-blue/20 transition-all"
  const labelClass = "block text-xs font-semibold uppercase tracking-wider text-ink-tertiary mb-2"

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5 max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()}
            className="p-1.5 rounded-lg border border-edge text-ink-tertiary hover:text-ink-primary hover:border-edge-strong transition-all">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-ink-primary">Nueva Nota de Crédito</h1>
            <p className="text-sm text-ink-tertiary mt-0.5">Emite una nota de crédito sobre una factura autorizada</p>
          </div>
        </div>

        {/* Result */}
        {result && (
          <div className={`flex items-start gap-3 px-4 py-3 rounded-lg border text-sm ${
            result.ok
              ? 'bg-green-500/10 border-green-500/20 text-green-600 dark:text-green-400'
              : result.warn
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400'
                : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
          }`}>
            {result.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
            <div>
              <p>{result.msg}</p>
              {result.seq && <p className="text-xs mt-0.5 opacity-80">N° {result.seq}</p>}
              {result.warn && (
                <button onClick={() => router.push('/notas-credito')}
                  className="mt-2 px-3 py-1.5 rounded-lg border border-amber-500/40 text-xs font-semibold hover:bg-amber-500/10 transition-all">
                  Ir al listado
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">

            {/* Factura original */}
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-ink-primary mb-4">Factura a modificar</h2>
              <div className="relative">
                <label className={labelClass}>Buscar factura autorizada</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
                  <input value={invoiceSearch} onChange={e => { setInvoiceSearch(e.target.value); setSelectedInvoice(null) }}
                    placeholder="Número de factura o nombre del cliente..."
                    className={`${inputClass} pl-9`} />
                  {searching && <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-ghost animate-spin" />}
                </div>
                {invoiceResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 z-50 mt-1 card-raised shadow-xl overflow-hidden rounded-lg">
                    {invoiceResults.map(inv => (
                      <button key={inv.id} onClick={() => selectInvoice(inv)}
                        className="w-full flex items-center justify-between px-4 py-3 hover:bg-edge-subtle transition-colors text-left border-b border-edge-subtle last:border-0">
                        <div>
                          <div className="text-sm font-semibold text-ink-primary font-mono">{getInvoiceLabel(inv)}</div>
                          <div className="text-xs text-ink-tertiary">{inv.invoice_data?.razonSocialComprador || '—'}</div>
                        </div>
                        <div className="text-xs text-ink-tertiary">{new Date(inv.created_at).toLocaleDateString('es-EC')}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {selectedInvoice && (
                <div className="mt-3 p-3 rounded-lg bg-green-500/5 border border-green-500/20">
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                    <div>
                      <span className="font-semibold text-ink-primary font-mono">{getInvoiceLabel(selectedInvoice)}</span>
                      <span className="text-ink-tertiary ml-2">— {selectedInvoice.invoice_data?.razonSocialComprador || '—'}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Motivo */}
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-ink-primary mb-4">Motivo</h2>
              <div>
                <label className={labelClass}>Motivo de la nota de crédito *</label>
                <input value={motivo} onChange={e => setMotivo(e.target.value)}
                  placeholder="Ej: Devolución de mercadería, error en precio..."
                  className={inputClass} />
              </div>
            </div>

            {/* Items */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-ink-primary">Detalle</h2>
                <button onClick={addItem}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-edge-subtle border border-edge text-xs font-medium text-ink-secondary hover:text-ink-primary hover:border-edge-strong transition-all">
                  <Plus className="w-3.5 h-3.5" /> Agregar ítem
                </button>
              </div>

              {/* Header */}
              <div className="grid grid-cols-12 gap-2 text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary pb-2 border-b border-edge-subtle mb-2">
                <span className="col-span-4">Descripción</span>
                <span className="col-span-2 text-right">Cant.</span>
                <span className="col-span-2 text-right">Precio</span>
                <span className="col-span-1 text-right">IVA</span>
                <span className="col-span-2 text-right">Total</span>
                <span className="col-span-1" />
              </div>

              <div className="space-y-2">
                {items.map(item => {
                  const lineTotal = Math.max(0, item.cantidad * item.precioUnitario - item.descuento)
                  return (
                    <div key={item.key} className="space-y-1">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <input value={item.descripcion} onChange={e => updateItem(item.key, 'descripcion', e.target.value)}
                        placeholder="Descripción" className={`${inputClass} col-span-4`} />
                      <input type="number" min="1" value={item.cantidad} onChange={e => updateItem(item.key, 'cantidad', Number(e.target.value))}
                        className={`${inputClass} col-span-2 text-right`} />
                      <input type="number" min="0" step="0.01" value={item.precioUnitario} onChange={e => updateItem(item.key, 'precioUnitario', Number(e.target.value))}
                        className={`${inputClass} col-span-2 text-right`} />
                      <select value={item.taxRate} onChange={e => updateItem(item.key, 'taxRate', Number(e.target.value))}
                        className={`${inputClass} col-span-1 px-1 text-center`}>
                        <option value={0}>0%</option>
                        <option value={15}>15%</option>
                      </select>
                      <span className="col-span-2 text-right text-sm font-medium text-ink-primary">
                        ${lineTotal.toFixed(2)}
                      </span>
                      <div className="col-span-1 flex justify-end">
                        {items.length > 1 && (
                          <button onClick={() => removeItem(item.key)}
                            className="p-1 rounded text-ink-ghost hover:text-red-500 transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    {returnToInventory && (
                      <LineProductPicker
                        productId={item.productId}
                        label={item.productLabel}
                        placeholder="Producto que regresa a bodega (opcional)"
                        hint="Sin producto, esta línea solo reduce la venta: el stock NO regresa al inventario."
                        onSelect={(p) => setItems(prev => prev.map(i => i.key === item.key
                          ? { ...i, productId: p?.id, productLabel: p ? `${p.code} — ${p.name}` : undefined }
                          : i))}
                      />
                    )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Devolución de mercadería */}
            <div className="card p-5">
              <label className="flex items-start gap-2 text-sm text-ink-primary cursor-pointer">
                <input type="checkbox" checked={returnToInventory} onChange={e => setReturnToInventory(e.target.checked)} className="mt-1" />
                <span>
                  <span className="font-medium">El cliente devuelve mercadería a mi inventario</span>
                  <span className="block text-xs text-ink-tertiary mt-0.5">
                    Vincula cada línea a su producto: el stock regresa a la misma bodega y al costo con el que se vendió, y el asiento revierte el costo de ventas.
                    Si es solo un descuento o ajuste de precio, déjalo sin marcar.
                  </span>
                </span>
              </label>
            </div>

            {/* Nota */}
            <div className="card p-5">
              <label className={labelClass}>Nota adicional (opcional)</label>
              <textarea value={nota} onChange={e => setNota(e.target.value)}
                rows={2} placeholder="Información adicional..."
                className={`${inputClass} resize-none`} />
            </div>
          </div>

          {/* Resumen */}
          <div className="space-y-4">
            <div className="card p-5 sticky top-6">
              <h2 className="text-sm font-semibold text-ink-primary mb-5">Resumen</h2>
              <div className="space-y-3 mb-5 pb-4 border-b border-edge-subtle">
                <div className="flex justify-between text-sm">
                  <span className="text-ink-tertiary">Subtotal</span>
                  <span className="text-ink-primary">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ink-tertiary">IVA</span>
                  <span className="text-ink-primary">${iva.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <span className="text-ink-primary">Total Modificación</span>
                  <span className="text-blue">${total.toFixed(2)}</span>
                </div>
              </div>
              <button onClick={submit} disabled={loading || locked || !selectedInvoice}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue text-sm font-semibold text-white hover:bg-blue/90 disabled:opacity-50 transition-all">
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4" /> Emitir al SRI</>}
              </button>
              <p className="text-xs text-center text-ink-ghost mt-3">Firmado con certificado digital</p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
