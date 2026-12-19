'use client'
import { useEffect, useMemo, useState } from 'react'
import { X, Loader2, CheckCircle2, AlertTriangle, Wallet } from 'lucide-react'
import { bankApi } from '../api'

const money = (n: number) =>
  new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n || 0)

export interface ApplyAdvanceInvoice {
  invoice_id: string
  number: string          // 001-001-000000123 o secuencial
  customer_id: string
  customer_name: string
  balance: number         // saldo pendiente actual
}

interface Props {
  open: boolean
  invoice: ApplyAdvanceInvoice | null
  onClose: () => void
  onApplied: () => void
}

/**
 * Aplica anticipos cobrados de un cliente a una factura autorizada.
 * El anticipo NO se factura ni cambia el IVA: solo reduce lo que el cliente debe.
 */
export function ApplyAdvanceModal({ open, invoice, onClose, onApplied }: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [credit, setCredit] = useState<Awaited<ReturnType<typeof bankApi.getCustomerAdvanceCredit>> | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<null | { amount: number; number: string | null; balanceAfter: number }>(null)

  useEffect(() => {
    if (!open || !invoice) return
    setError(''); setDone(null); setSelectedId(''); setAmount(''); setCredit(null)
    setLoading(true)
    bankApi.getCustomerAdvanceCredit(invoice.customer_id)
      .then(r => {
        setCredit(r)
        if (r.advances.length === 1) pick(r.advances[0], invoice.balance)
      })
      .catch((e: any) => setError(e.message || 'No se pudo consultar los anticipos del cliente'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, invoice?.invoice_id])

  const selected = useMemo(() => credit?.advances.find(a => a.id === selectedId), [credit, selectedId])

  function pick(a: { id: string; available_balance: number }, balance: number) {
    setSelectedId(a.id)
    setAmount(Math.min(a.available_balance, balance).toFixed(2))
  }

  if (!open || !invoice) return null

  const num = Number(amount)
  const max = selected ? Math.min(selected.available_balance, invoice.balance) : 0
  const invalid = !selected || !(num > 0) || num > max + 0.009
  const after = Math.max(0, invoice.balance - (num > 0 ? num : 0))

  async function apply() {
    if (!selected || invalid) return
    setBusy(true); setError('')
    try {
      const r = await bankApi.applyAdvance({ advance_id: selected.id, invoice_id: invoice!.invoice_id, amount: num })
      setDone({ amount: r.amount, number: r.advance_number, balanceAfter: r.invoice_balance_after })
      onApplied()
    } catch (e: any) {
      setError(e.message || 'No se pudo aplicar el anticipo')
    } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="card-raised w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-ink-primary">Aplicar anticipo a la factura</h3>
              <p className="text-xs text-ink-tertiary mt-0.5">
                Factura <span className="font-mono">{invoice.number}</span> · {invoice.customer_name}
              </p>
            </div>
          </div>
          <button onClick={onClose} disabled={busy} className="text-ink-ghost hover:text-ink-secondary"><X className="w-4 h-4" /></button>
        </div>

        {done ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-ink-secondary">
              <p className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                <CheckCircle2 className="w-4 h-4" /> Anticipo aplicado
              </p>
              Se aplicaron <b className="font-mono">{money(done.amount)}</b> del anticipo {done.number ?? ''}.
              {done.balanceAfter > 0.009
                ? <> El cliente aún debe <b className="font-mono">{money(done.balanceAfter)}</b>.</>
                : <> La factura quedó <b>totalmente cancelada</b>.</>}
            </div>
            <button onClick={onClose} className="w-full py-2.5 rounded-lg bg-blue text-sm font-semibold text-white hover:bg-blue-hover">Cerrar</button>
          </div>
        ) : loading ? (
          <div className="flex items-center gap-2 py-10 justify-center text-sm text-ink-tertiary">
            <Loader2 className="w-4 h-4 animate-spin" /> Buscando anticipos del cliente…
          </div>
        ) : !credit || credit.advances.length === 0 ? (
          <div className="rounded-lg border border-edge-subtle bg-edge-subtle/40 p-4 text-sm text-ink-secondary">
            Este cliente no tiene anticipos con saldo disponible. Primero registra el cobro en
            <b> Banco → Anticipos</b> y vuelve aquí.
            {error && <p className="mt-2 text-red-600 dark:text-red-400">{error}</p>}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-ink-secondary leading-relaxed">
              El anticipo <b>no cambia la factura ni el IVA</b>: la factura ya se emitió por su total.
              Aplicarlo solo descuenta ese valor de lo que el cliente debe (y se registra el asiento contable).
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-ink-tertiary">Saldo actual de la factura</span>
              <span className="font-mono font-bold text-ink-primary">{money(invoice.balance)}</span>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-tertiary">Anticipos disponibles</p>
              {credit.advances.map(a => (
                <button key={a.id} type="button" onClick={() => pick(a, invoice.balance)}
                  className={`w-full text-left rounded-lg border p-3 transition-all ${
                    selectedId === a.id ? 'border-emerald-500/60 bg-emerald-500/5' : 'border-edge-subtle hover:border-edge'}`}>
                  <div className="flex justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-ink-primary">{a.number ?? 'Anticipo'}</span>
                    <span className="font-mono text-sm text-emerald-700 dark:text-emerald-400">{money(a.available_balance)}</span>
                  </div>
                  <p className="text-[11px] text-ink-tertiary mt-0.5 truncate">
                    {a.concept || 'Sin concepto'}{a.quotation_number ? ` · Cotización ${a.quotation_number}` : ' · Sin cotización (crédito libre)'}
                  </p>
                </button>
              ))}
            </div>

            {selected && (
              <div className="space-y-2">
                <label className="text-[10px] font-semibold uppercase tracking-widest text-ink-tertiary">Monto a aplicar</label>
                <input type="number" step="0.01" min="0.01" max={max} value={amount}
                  onChange={e => setAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-edge bg-surface text-sm font-mono text-ink-primary focus:outline-none focus:border-blue" />
                <p className="text-[11px] text-ink-tertiary">Máximo {money(max)} (el menor entre el saldo del anticipo y el de la factura).</p>
                {num > max + 0.009 && (
                  <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> El monto supera el máximo permitido.
                  </p>
                )}
                <div className="flex justify-between text-sm pt-1">
                  <span className="text-ink-tertiary">Saldo de la factura después</span>
                  <span className="font-mono font-bold text-ink-primary">{money(after)}</span>
                </div>
              </div>
            )}

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <div className="flex gap-3">
              <button onClick={onClose} disabled={busy}
                className="flex-1 py-2.5 rounded-lg border border-edge text-sm text-ink-secondary hover:text-ink-primary disabled:opacity-50">Cancelar</button>
              <button onClick={apply} disabled={busy || invalid}
                className="flex-1 py-2.5 rounded-lg bg-blue text-sm font-semibold text-white hover:bg-blue-hover disabled:opacity-50 flex items-center justify-center gap-2">
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Aplicar anticipo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
