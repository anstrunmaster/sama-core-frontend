'use client'
import { useEffect, useMemo, useState } from 'react'
import {
  Percent, Calendar, RefreshCw, Loader2, AlertCircle, X, Info, AlertTriangle,
  CheckCircle2, Printer, Search,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { reportsApi } from '../api-4d'
import { type MarginsReport, type MarginRow, fmtMoney, fmtDate } from '../types-4d'

type Tab = 'product' | 'customer'

const Amount = ({ value }: { value: number }) => (
  <>{Math.abs(value) < 0.005 ? '—' : value < 0 ? `(${fmtMoney(Math.abs(value))})` : fmtMoney(value)}</>
)

function marginColor(pct: number | null, incomplete: boolean) {
  if (pct === null) return 'text-ink-tertiary'
  if (incomplete) return 'text-amber-600 dark:text-amber-400'
  if (pct < 0) return 'text-red-600 dark:text-red-400'
  if (pct < 15) return 'text-amber-600 dark:text-amber-400'
  return 'text-green-600 dark:text-green-400'
}

export default function MargenesPage() {
  const today = new Date()
  const yearStart = new Date(today.getFullYear(), 0, 1).toISOString().slice(0, 10)
  const todayStr = today.toISOString().slice(0, 10)

  const [from, setFrom] = useState(yearStart)
  const [to, setTo] = useState(todayStr)
  const [tab, setTab] = useState<Tab>('product')
  const [data, setData] = useState<MarginsReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      setData(await reportsApi.margins(from, to))
    } catch (e: any) {
      setError(e.message || 'Error al cargar')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to])

  function presetCurrentMonth() {
    const d = new Date()
    setFrom(new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10))
    setTo(new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10))
  }
  function presetCurrentYear() { setFrom(yearStart); setTo(todayStr) }
  function presetLastYear() {
    const y = new Date().getFullYear() - 1
    setFrom(new Date(y, 0, 1).toISOString().slice(0, 10))
    setTo(new Date(y, 11, 31).toISOString().slice(0, 10))
  }

  const rows: MarginRow[] = useMemo(() => {
    const list = (tab === 'product' ? data?.by_product : data?.by_customer) ?? []
    const term = q.trim().toLowerCase()
    return term ? list.filter((r) => `${r.name} ${r.code ?? ''}`.toLowerCase().includes(term)) : list
  }, [data, tab, q])

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5">

        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <Percent className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold text-ink-primary">Márgenes por Producto y Cliente</h1>
            </div>
            <p className="text-sm text-ink-tertiary mt-0.5">
              Cuánto ganas realmente en cada venta, del {fmtDate(from)} al {fmtDate(to)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => window.print()} disabled={!data} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all">
              <Printer className="w-3.5 h-3.5" />Imprimir
            </button>
            <button onClick={load} disabled={loading} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex gap-2.5 px-4 py-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-ink-secondary">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              <strong>Cómo se calcula:</strong> Ingreso = lo facturado sin IVA. Costo = lo que te costaba la mercadería
              al momento de venderla (costo promedio del inventario). Utilidad = Ingreso − Costo. Margen % = Utilidad ÷ Ingreso.
              Las notas de crédito restan ingreso (y costo si devolvieron mercadería).
            </p>
            <p>
              <strong>Colores:</strong> verde, margen sano (15 % o más); ámbar, margen bajo o <em>costo incompleto</em>
              (faltan costos y el margen real es menor al mostrado); rojo, vendes por debajo del costo. Los servicios no tienen costo de inventario.
            </p>
          </div>
        </div>

        <div className="card p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {([['Desde', from, setFrom], ['Hasta', to, setTo]] as const).map(([label, val, set]) => (
              <div key={label}>
                <label className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5 flex items-center gap-1">
                  <Calendar className="w-2.5 h-2.5" />{label}
                </label>
                <input type="date" value={val} onChange={(e) => e.target.value && set(e.target.value)} className="field w-full" />
              </div>
            ))}
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {[{ label: 'Mes actual', action: presetCurrentMonth }, { label: 'Año a la fecha', action: presetCurrentYear }, { label: 'Año anterior', action: presetLastYear }].map(({ label, action }) => (
              <button key={label} onClick={action} className="px-3 py-1.5 rounded-lg bg-edge-subtle border border-edge text-xs text-ink-secondary hover:text-ink-primary hover:border-edge-strong transition-all">
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span></div>
            <button onClick={() => setError('')}><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {loading && !data && (
          <div className="card py-16 text-center">
            <Loader2 className="w-6 h-6 text-blue-600 dark:text-blue-400 animate-spin mx-auto mb-3" />
            <p className="text-sm text-ink-tertiary">Calculando márgenes...</p>
          </div>
        )}

        {data && (
          <>
            {data.warnings.length > 0 && (
              <div className="space-y-2">
                {data.warnings.map((w) => (
                  <div key={w.code} className="flex gap-2.5 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{w.message}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Ingresos" value={fmtMoney(data.totals.revenue)} color="#60a5fa" />
              <Stat label="Costo de ventas" value={fmtMoney(data.totals.cost)} color="#f87171" />
              <Stat label="Utilidad" value={fmtMoney(data.totals.profit)} color="#22c55e" />
              <div className="card p-4">
                <div className="flex items-center gap-1.5 mb-2">
                  {data.ledger.ok ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <AlertTriangle className="w-3 h-3 text-amber-500" />}
                  <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">Margen global</span>
                </div>
                <div className="text-base font-bold tabular-nums text-ink-primary">
                  {data.totals.margin_pct === null ? '—' : `${data.totals.margin_pct.toFixed(1)} %`}
                </div>
                <div className="text-[10px] text-ink-tertiary mt-0.5">
                  {data.ledger.ok ? 'Cuadra con el Estado de Resultados' : 'Difiere de la contabilidad (ver aviso)'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex gap-1.5">
                {([['product', 'Por producto'], ['customer', 'Por cliente']] as const).map(([k, label]) => (
                  <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-lg text-sm border transition-all ${tab === k ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400 font-semibold' : 'bg-edge-subtle border-edge text-ink-secondary hover:text-ink-primary'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'product' ? 'Buscar producto...' : 'Buscar cliente...'} className="field pl-9" />
              </div>
            </div>

            <div className="card overflow-x-auto">
              <table className="w-full min-w-[820px]">
                <thead>
                  <tr className="text-[10px] uppercase tracking-widest text-ink-tertiary border-b border-edge-subtle">
                    <th className="px-5 py-3 text-left font-semibold">{tab === 'product' ? 'Producto' : 'Cliente'}</th>
                    <th className="px-3 py-3 text-right font-semibold">{tab === 'product' ? 'Cantidad' : 'Facturas'}</th>
                    <th className="px-3 py-3 text-right font-semibold">Ingreso</th>
                    <th className="px-3 py-3 text-right font-semibold">Costo</th>
                    <th className="px-3 py-3 text-right font-semibold">Utilidad</th>
                    <th className="px-3 py-3 text-right font-semibold">Margen</th>
                    <th className="px-5 py-3 text-right font-semibold">% del ingreso</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-ink-tertiary">Sin ventas en el período.</td></tr>
                  )}
                  {rows.map((r) => (
                    <tr key={r.key} className="border-t border-edge-subtle">
                      <td className="px-5 py-2.5 text-sm text-ink-primary">
                        {r.code && <span className="font-mono text-[11px] text-ink-tertiary mr-2">{r.code}</span>}
                        {r.name}
                        {r.incomplete && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400" title={`Ingreso sin costo registrado: ${fmtMoney(r.uncosted_revenue)}`}>
                            costo incompleto
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums text-ink-secondary">{tab === 'product' ? r.quantity : r.invoices}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums"><Amount value={r.revenue} /></td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums text-ink-secondary"><Amount value={r.cost} /></td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm font-semibold tabular-nums"><Amount value={r.profit} /></td>
                      <td className={`px-3 py-2.5 text-right font-mono text-sm font-semibold tabular-nums ${marginColor(r.margin_pct, r.incomplete)}`}>
                        {r.margin_pct === null ? '—' : `${r.margin_pct.toFixed(1)} %`}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs tabular-nums text-ink-tertiary">{r.share_pct === null ? '—' : `${r.share_pct.toFixed(1)} %`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="card p-4">
      <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">{label}</span>
      <div className="text-base font-bold tabular-nums mt-2" style={{ color }}>{value}</div>
    </div>
  )
}
