'use client'
import { useEffect, useState } from 'react'
import {
  DollarSign, Calendar, RefreshCw, Loader2, AlertCircle, X, Info,
  ArrowDownCircle, ArrowUpCircle, Wallet, CheckCircle2, AlertTriangle,
  ChevronRight, ChevronDown, Printer,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { reportsApi } from '../api-4d'
import { type CashFlowStatement, type CashFlowActivity, fmtMoney, fmtDate } from '../types-4d'

const ACTIVITY_COLOR: Record<CashFlowActivity['key'], string> = {
  OPERATING: '#60a5fa',
  INVESTING: '#fbbf24',
  FINANCING: '#a78bfa',
}

export default function FlujoEfectivoPage() {
  const today = new Date()
  const yearStart = new Date(today.getFullYear(), 0, 1).toISOString().slice(0, 10)
  const todayStr = today.toISOString().slice(0, 10)

  const [from, setFrom] = useState(yearStart)
  const [to, setTo] = useState(todayStr)
  const [data, setData] = useState<CashFlowStatement | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})

  async function load() {
    setLoading(true)
    setError('')
    try {
      setData(await reportsApi.cashFlow(from, to))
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
  function presetCurrentYear() {
    setFrom(yearStart)
    setTo(todayStr)
  }
  function presetLastYear() {
    const y = new Date().getFullYear() - 1
    setFrom(new Date(y, 0, 1).toISOString().slice(0, 10))
    setTo(new Date(y, 11, 31).toISOString().slice(0, 10))
  }

  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }))

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <DollarSign className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold text-ink-primary">Estado de Flujo de Efectivo</h1>
            </div>
            <p className="text-sm text-ink-tertiary mt-0.5">
              Cobros y pagos reales del {fmtDate(from)} al {fmtDate(to)} (método directo)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              disabled={!data}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
            <button
              onClick={load}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Ayuda */}
        <div className="flex gap-2.5 px-4 py-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-ink-secondary">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              <strong>Qué muestra:</strong> el dinero que realmente entró y salió de caja y bancos. Una venta a crédito
              no aparece hasta que la cobras, y una compra a crédito no aparece hasta que la pagas.
              Por eso es distinto del Estado de Resultados, que sí cuenta lo facturado.
            </p>
            <p>
              <strong>De dónde sale:</strong> de los asientos contabilizados que tocan cuentas de caja o bancos.
              Registra tus cobros y pagos desde <em>Bancos</em> para que aparezcan aquí. Haz clic en un renglón para
              ver las cuentas que lo forman.
            </p>
          </div>
        </div>

        {/* Filtros */}
        <div className="card p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5 flex items-center gap-1">
                <Calendar className="w-2.5 h-2.5" />
                Desde
              </label>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field w-full" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5 flex items-center gap-1">
                <Calendar className="w-2.5 h-2.5" />
                Hasta
              </label>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field w-full" />
            </div>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {[
              { label: 'Mes actual', action: presetCurrentMonth },
              { label: 'Año a la fecha', action: presetCurrentYear },
              { label: 'Año anterior', action: presetLastYear },
            ].map(({ label, action }) => (
              <button
                key={label}
                onClick={action}
                className="flex items-center px-3 py-1.5 rounded-lg bg-edge-subtle border border-edge text-xs text-ink-secondary hover:text-ink-primary hover:border-edge-strong transition-all"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="text-red-600/60 dark:text-red-400/60 hover:text-red-600 dark:hover:text-red-400 transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {loading && !data && (
          <div className="card py-16 text-center">
            <Loader2 className="w-6 h-6 text-blue-600 dark:text-blue-400 animate-spin mx-auto mb-3" />
            <p className="text-sm text-ink-tertiary">Calculando flujo de efectivo...</p>
          </div>
        )}

        {data && (
          <>
            {/* Advertencias */}
            {data.warnings.length > 0 && (
              <div className="space-y-2">
                {data.warnings.map((w) => (
                  <div key={w.code} className="flex gap-2.5 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{w.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Resumen */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard label="Efectivo al inicio" value={data.opening_cash} icon={Wallet} color="#94a3b8" />
              <StatCard
                label="Variación del período"
                value={data.net_change}
                icon={data.net_change >= 0 ? ArrowDownCircle : ArrowUpCircle}
                color={data.net_change >= 0 ? '#22c55e' : '#f87171'}
              />
              <StatCard label="Efectivo al final" value={data.closing_cash} icon={Wallet} color="#60a5fa" emphasized />
              <div className="card p-4">
                <div className="flex items-center gap-1.5 mb-2">
                  {data.reconciliation.ok
                    ? <CheckCircle2 className="w-3 h-3 text-green-500" />
                    : <AlertTriangle className="w-3 h-3 text-amber-500" />}
                  <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">Cuadre</span>
                </div>
                <div className={`text-sm font-bold ${data.reconciliation.ok ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {data.reconciliation.ok ? 'Cuadra con caja y bancos' : `Diferencia ${fmtMoney(data.reconciliation.difference)}`}
                </div>
                <div className="text-[10px] text-ink-tertiary mt-0.5">{data.entries_counted} asiento(s) con movimiento</div>
              </div>
            </div>

            {/* Actividades */}
            <div className="card overflow-hidden">
              <table className="w-full">
                <tbody>
                  <tr className="border-b border-edge-subtle">
                    <td className="px-5 py-3 text-xs font-semibold text-ink-secondary" colSpan={2}>Efectivo al inicio del período</td>
                    <td className="px-5 py-3 text-right font-mono text-sm font-bold tabular-nums text-ink-primary">{fmtMoney(data.opening_cash)}</td>
                  </tr>

                  {data.activities.map((act) => {
                    const color = ACTIVITY_COLOR[act.key]
                    return (
                      <ActivityBlock key={act.key} act={act} color={color} open={open} toggle={toggle} />
                    )
                  })}

                  <tr className="bg-blue-500/10 border-y border-blue-500/20">
                    <td className="px-5 py-3" colSpan={2}>
                      <span className="text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
                        Variación neta del efectivo
                      </span>
                    </td>
                    <td className={`px-5 py-3 text-right font-mono text-base font-bold tabular-nums ${data.net_change >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-red-600 dark:text-red-400'}`}>
                      {fmtMoney(data.net_change)}
                    </td>
                  </tr>
                  <tr className="bg-green-500/10">
                    <td className="px-5 py-4" colSpan={2}>
                      <span className="text-sm font-bold uppercase tracking-widest text-green-600 dark:text-green-400">
                        Efectivo al final del período
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-xl font-bold tabular-nums text-green-600 dark:text-green-400">
                      {fmtMoney(data.closing_cash)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Cuentas de efectivo */}
            {data.cash_accounts.length > 0 && (
              <div className="card overflow-hidden">
                <div className="px-5 py-3 border-b border-edge-subtle">
                  <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">
                    Cuentas de caja y bancos incluidas
                  </span>
                </div>
                <table className="w-full">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-widest text-ink-tertiary">
                      <th className="px-5 py-2 text-left font-semibold">Cuenta</th>
                      <th className="px-5 py-2 text-right font-semibold">Inicio</th>
                      <th className="px-5 py-2 text-right font-semibold">Final</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.cash_accounts.map((a) => (
                      <tr key={a.id} className="border-t border-edge-subtle">
                        <td className="px-5 py-2.5 text-sm text-ink-primary">
                          <span className="font-mono text-[11px] text-ink-tertiary mr-2">{a.code}</span>{a.name}
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono text-sm tabular-nums text-ink-secondary">{fmtMoney(a.opening)}</td>
                        <td className="px-5 py-2.5 text-right font-mono text-sm tabular-nums text-ink-primary">{fmtMoney(a.closing)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}

// ─── Subcomponentes ────────────────────────────────────────────────

function StatCard({ label, value, icon: Icon, color, emphasized }: {
  label: string
  value: number
  icon?: any
  color: string
  emphasized?: boolean
}) {
  return (
    <div className={`card p-4 ${emphasized ? 'border-edge-strong' : ''}`}>
      <div className="flex items-center gap-1.5 mb-2">
        {Icon && <Icon className="w-3 h-3" style={{ color }} />}
        <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">{label}</span>
      </div>
      <div className="text-base font-bold tabular-nums" style={{ color }}>{fmtMoney(value)}</div>
    </div>
  )
}

function Amount({ value }: { value: number }) {
  // Salidas entre paréntesis, como en un estado financiero.
  return <>{value < 0 ? `(${fmtMoney(Math.abs(value))})` : fmtMoney(value)}</>
}

function ActivityBlock({ act, color, open, toggle }: {
  act: CashFlowActivity
  color: string
  open: Record<string, boolean>
  toggle: (k: string) => void
}) {
  return (
    <>
      <tr style={{ backgroundColor: `${color}12` }}>
        <td colSpan={3} className="px-5 py-2">
          <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>{act.label}</span>
        </td>
      </tr>
      {act.concepts.length === 0 && (
        <tr className="border-b border-edge-subtle">
          <td colSpan={3} className="px-5 py-2.5 text-xs text-ink-tertiary">Sin movimientos en el período.</td>
        </tr>
      )}
      {act.concepts.map((c) => {
        const k = `${act.key}:${c.key}`
        const isOpen = !!open[k]
        return (
          <FragmentRows key={k}>
            <tr
              onClick={() => toggle(k)}
              className="border-b border-edge-subtle hover:bg-edge-subtle transition-colors cursor-pointer"
              title={c.help}
            >
              <td className="px-5 py-2.5 w-8 text-ink-tertiary">
                {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </td>
              <td className="px-2 py-2.5 text-sm text-ink-primary">
                {c.label}
                <span className="ml-2 text-[10px] text-ink-tertiary">{c.entries} asiento(s)</span>
              </td>
              <td className={`px-5 py-2.5 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${c.amount < 0 ? 'text-red-600 dark:text-red-400' : 'text-ink-primary'}`}>
                <Amount value={c.amount} />
              </td>
            </tr>
            {isOpen && (
              <>
                <tr className="bg-edge-subtle/50">
                  <td />
                  <td colSpan={2} className="px-2 py-1.5 text-[11px] text-ink-tertiary">{c.help}</td>
                </tr>
                {c.accounts.map((a) => (
                  <tr key={a.code} className="bg-edge-subtle/50">
                    <td />
                    <td className="px-2 py-1.5 text-xs text-ink-secondary">
                      <span className="font-mono text-[11px] text-ink-tertiary mr-2">{a.code}</span>{a.name}
                    </td>
                    <td className="px-5 py-1.5 text-right font-mono text-xs tabular-nums text-ink-secondary whitespace-nowrap">
                      <Amount value={a.amount} />
                    </td>
                  </tr>
                ))}
              </>
            )}
          </FragmentRows>
        )
      })}
      <tr className="bg-edge-subtle border-b border-edge-subtle">
        <td className="px-5 py-2.5" colSpan={2}>
          <span className="text-xs font-semibold text-ink-secondary">Flujo neto de {act.label.toLowerCase()}</span>
        </td>
        <td className="px-5 py-2.5 text-right font-mono text-sm font-bold tabular-nums" style={{ color }}>
          <Amount value={act.total} />
        </td>
      </tr>
    </>
  )
}

function FragmentRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
