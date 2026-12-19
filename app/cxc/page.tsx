'use client'
import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle, RefreshCw, Search, X,
  TrendingUp, Clock, AlertTriangle, CheckCircle2, FileText,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { bankApi } from '../banco/api'
import { ApplyAdvanceModal, type ApplyAdvanceInvoice } from '../banco/components/ApplyAdvanceModal'
import {
  cxcApi,
  fmtMoney, fmtDate, bucketColor,
  type ReceivablesResponse, type ReceivableRow,
} from './api-cxc'

const BUCKETS = [
  { value: '',        label: 'Todos'      },
  { value: 'current', label: 'Al día'     },
  { value: '1_30',    label: '1-30 días'  },
  { value: '31_60',   label: '31-60 días' },
  { value: '61_90',   label: '61-90 días' },
  { value: '90_plus', label: '+90 días'   },
]

export default function CxCPage() {
  const [data, setData]       = useState<ReceivablesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')
  const [bucket,    setBucket]    = useState('')
  const [search,    setSearch]    = useState('')
  const [dateFrom,  setDateFrom]  = useState('')
  const [dateTo,    setDateTo]    = useState('')
  const [page,      setPage]      = useState(1)
  // Crédito de anticipos por cliente (id → total disponible) y factura a la que se aplica
  const [credit, setCredit] = useState<Record<string, number>>({})
  const [applyTo, setApplyTo] = useState<ApplyAdvanceInvoice | null>(null)

  const loadCredit = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        bankApi.listAdvances({ type: 'CUSTOMER', status: 'AVAILABLE', limit: 100 }),
        bankApi.listAdvances({ type: 'CUSTOMER', status: 'PARTIALLY_APPLIED', limit: 100 }),
      ])
      const map: Record<string, number> = {}
      for (const x of [...(a?.data ?? []), ...(b?.data ?? [])]) {
        if (!x.customer_id) continue
        map[x.customer_id] = (map[x.customer_id] ?? 0) + Number(x.available_balance ?? 0)
      }
      setCredit(map)
    } catch { setCredit({}) } // el crédito es informativo: si falla, la cartera sigue funcionando
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await cxcApi.getReceivables({
        bucket:    bucket    || undefined,
        date_from: dateFrom  || undefined,
        date_to:   dateTo    || undefined,
        page,
        limit: 50,
      })
      setData(res)
    } catch (e: any) {
      setError(e.message || 'Error al cargar cartera')
    } finally {
      setLoading(false)
    }
  }, [bucket, dateFrom, dateTo, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadCredit() }, [loadCredit])

  const rows: ReceivableRow[] = (data?.data ?? []).filter(r => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      r.customer?.name.toLowerCase().includes(q) ||
      r.customer?.identification.includes(q) ||
      r.sequential.includes(q)
    )
  })

  const summary = data?.summary

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5">

        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold text-ink-primary">Cuentas por Cobrar</h1>
            </div>
            <p className="text-sm text-ink-tertiary mt-0.5">
              Cartera pendiente de cobro · {summary?.count ?? 0} facturas
            </p>
          </div>
          <button onClick={load} disabled={loading}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-tertiary mb-1">Total por cobrar</p>
              <p className="text-2xl font-bold text-ink-primary tabular-nums">{fmtMoney(summary.total_receivable)}</p>
              <p className="text-[11px] text-ink-ghost mt-1">{summary.count} facturas pendientes</p>
            </div>
            <SummaryCard label="Al día"      amount={summary.current}      icon={<CheckCircle2 className="w-4 h-4 text-green-500" />}  color="text-green-600 dark:text-green-400"  onClick={() => { setBucket('current'); setPage(1) }} active={bucket === 'current'} />
            <SummaryCard label="1-30 días"   amount={summary.days_1_30}    icon={<Clock className="w-4 h-4 text-blue-500" />}           color="text-blue-600 dark:text-blue-400"    onClick={() => { setBucket('1_30');   setPage(1) }} active={bucket === '1_30'} />
            <SummaryCard label="31-90 días"  amount={summary.days_31_60 + summary.days_61_90} icon={<AlertTriangle className="w-4 h-4 text-amber-500" />} color="text-amber-600 dark:text-amber-400" onClick={() => { setBucket('31_60'); setPage(1) }} active={bucket === '31_60' || bucket === '61_90'} />
            <SummaryCard label="+90 días"    amount={summary.days_90_plus} icon={<AlertCircle className="w-4 h-4 text-red-500" />}      color="text-red-600 dark:text-red-400"      onClick={() => { setBucket('90_plus'); setPage(1) }} active={bucket === '90_plus'} />
          </div>
        )}

        <div className="card p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-ghost pointer-events-none" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Buscar cliente, RUC o N° factura..." className="field pl-10 w-full" />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-ghost hover:text-ink-tertiary">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1) }} className="field w-full" />
            <input type="date" value={dateTo}   onChange={e => { setDateTo(e.target.value);   setPage(1) }} className="field w-full" />
          </div>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {BUCKETS.map(b => (
              <button key={b.value} onClick={() => { setBucket(b.value); setPage(1) }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  bucket === b.value
                    ? 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400'
                    : 'bg-edge-subtle border-edge text-ink-tertiary hover:text-ink-primary'
                }`}>
                {b.label}
              </button>
            ))}
            {(bucket || search || dateFrom || dateTo) && (
              <button onClick={() => { setBucket(''); setSearch(''); setDateFrom(''); setDateTo(''); setPage(1) }}
                className="px-3 py-1.5 rounded-lg border border-edge text-xs text-ink-ghost hover:text-red-500 hover:border-red-500/20 hover:bg-red-500/10 transition-all flex items-center gap-1">
                <X className="w-3 h-3" /> Limpiar
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
          </div>
        )}

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-surface-raised">
                <tr className="border-b border-edge-subtle">
                  {['Factura','Cliente','Fecha','Total','Cobrado','Retenido','N. crédito','Saldo','Antigüedad',''].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-ink-tertiary whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-edge-subtle">
                      {Array.from({ length: 8 }).map((_, j) => (
                        <td key={j} className="px-4 py-3.5"><div className="h-4 bg-edge-subtle rounded animate-pulse" /></td>
                      ))}
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-16 text-center">
                      <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-3" />
                      <p className="text-sm font-medium text-ink-primary mb-1">
                        {bucket || search ? 'Sin resultados para los filtros aplicados' : '¡Sin cartera pendiente!'}
                      </p>
                    </td>
                  </tr>
                ) : rows.map(r => {
                  const bc = bucketColor(r.bucket)
                  return (
                    <tr key={r.invoice_id} className="border-b border-edge-subtle hover:bg-edge-subtle transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-ink-ghost shrink-0" />
                          <span className="font-mono text-xs font-semibold text-ink-primary">{r.sequential}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-medium text-ink-primary truncate max-w-[180px]">{r.customer?.name ?? '—'}</p>
                        <p className="text-[11px] text-ink-ghost font-mono">{r.customer?.identification ?? ''}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary whitespace-nowrap">{fmtDate(r.issue_date)}</td>
                      <td className="px-4 py-3.5 text-sm font-mono text-ink-primary whitespace-nowrap">{fmtMoney(r.total)}</td>
                      <td className="px-4 py-3.5 text-sm font-mono text-green-600 dark:text-green-400 whitespace-nowrap">{r.paid > 0 ? fmtMoney(r.paid) : '—'}</td>
                      <td className="px-4 py-3.5 text-sm font-mono text-amber-600 dark:text-amber-400 whitespace-nowrap">{r.withheld > 0 ? fmtMoney(r.withheld) : '—'}</td>
                      <td className="px-4 py-3.5 text-sm font-mono text-rose-600 dark:text-rose-400 whitespace-nowrap" title="Notas de crédito autorizadas: restan del saldo de esta factura">
                        {(r.credited ?? 0) > 0 ? fmtMoney(r.credited ?? 0) : '—'}
                        {(r.debited ?? 0) > 0 && <span className="block text-[10px] text-ink-tertiary" title="Notas de débito: suman al saldo">+ ND {fmtMoney(r.debited ?? 0)}</span>}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-sm font-bold text-ink-primary tabular-nums">{fmtMoney(r.balance)}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${bc.bg} ${bc.text} ${bc.border}`}>
                          {r.days_age === 0 ? 'Hoy' : `${r.days_age}d`}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {r.customer && (credit[r.customer.id] ?? 0) > 0.009 && (
                          <button
                            onClick={() => setApplyTo({
                              invoice_id: r.invoice_id, number: r.sequential,
                              customer_id: r.customer!.id, customer_name: r.customer!.name, balance: r.balance,
                            })}
                            title="Este cliente tiene anticipos cobrados con saldo. Aplícalos para reducir lo que debe."
                            className="mr-3 px-2 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20">
                            Anticipo {fmtMoney(credit[r.customer.id])}
                          </button>
                        )}
                        {r.pdf_s3_url && (
                          <a href={r.pdf_s3_url} target="_blank" rel="noopener noreferrer"
                            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline">PDF</a>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {data && data.pagination.pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-edge-subtle">
              <span className="text-xs text-ink-tertiary">Página {data.pagination.page} de {data.pagination.pages} · {data.pagination.total} facturas</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1 || loading}
                  className="px-3 py-1.5 rounded-lg border border-edge text-xs text-ink-secondary hover:text-ink-primary disabled:opacity-30 transition-all">Anterior</button>
                <button onClick={() => setPage(p => p + 1)} disabled={page >= data.pagination.pages || loading}
                  className="px-3 py-1.5 rounded-lg border border-edge text-xs text-ink-secondary hover:text-ink-primary disabled:opacity-30 transition-all">Siguiente</button>
              </div>
            </div>
          )}
        </div>

      </div>
      <ApplyAdvanceModal
        open={!!applyTo}
        invoice={applyTo}
        onClose={() => setApplyTo(null)}
        onApplied={() => { load(); loadCredit() }}
      />
    </DashboardLayout>
  )
}

function SummaryCard({ label, amount, icon, color, onClick, active }: {
  label: string; amount: number; icon: React.ReactNode; color: string; onClick: () => void; active: boolean
}) {
  return (
    <button onClick={onClick}
      className={`card p-4 text-left transition-all hover:border-edge-strong ${active ? 'ring-2 ring-blue-500/30 border-blue-500/20' : ''}`}>
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-tertiary">{label}</span>
      </div>
      <p className={`text-lg font-bold tabular-nums ${color}`}>{fmtMoney(amount)}</p>
    </button>
  )
}
