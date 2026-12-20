'use client'
import { Fragment, useEffect, useState } from 'react'
import {
  Layers, Calendar, RefreshCw, Loader2, AlertCircle, X, Info,
  CheckCircle2, AlertTriangle, ChevronRight, ChevronDown, Printer, Wallet,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { reportsApi } from '../api-4d'
import { type EquityStatement, type EquityColumnKey, fmtMoney, fmtDate } from '../types-4d'

const Amount = ({ value }: { value: number }) => (
  <>{Math.abs(value) < 0.005 ? '—' : value < 0 ? `(${fmtMoney(Math.abs(value))})` : fmtMoney(value)}</>
)

export default function PatrimonioPage() {
  const today = new Date()
  const yearStart = new Date(today.getFullYear(), 0, 1).toISOString().slice(0, 10)
  const todayStr = today.toISOString().slice(0, 10)

  const [from, setFrom] = useState(yearStart)
  const [to, setTo] = useState(todayStr)
  const [data, setData] = useState<EquityStatement | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})

  async function load() {
    setLoading(true)
    setError('')
    try {
      setData(await reportsApi.equityChanges(from, to))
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

  const cols = data?.columns ?? []

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5">

        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold text-ink-primary">Estado de Cambios en el Patrimonio</h1>
            </div>
            <p className="text-sm text-ink-tertiary mt-0.5">
              Cómo cambió el patrimonio del {fmtDate(from)} al {fmtDate(to)}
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

        <div className="flex gap-2.5 px-4 py-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-ink-secondary">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              <strong>Qué muestra:</strong> parte del patrimonio al inicio del período, suma lo que lo aumentó o disminuyó
              (aportes de socios, utilidad o pérdida, dividendos) y llega al patrimonio final. Cada columna es un
              componente: capital, reservas, resultados acumulados y resultado del ejercicio.
            </p>
            <p>
              <strong>Cómo leerlo:</strong> el total del patrimonio final debe ser igual al del Balance General. El
              &quot;traspaso del resultado&quot; solo mueve dinero entre columnas (del resultado del ejercicio a resultados
              acumulados) y no cambia el total. Los montos entre paréntesis son disminuciones. Haz clic en un renglón
              para ver las cuentas que lo forman.
            </p>
          </div>
        </div>

        <div className="card p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5 flex items-center gap-1">
                <Calendar className="w-2.5 h-2.5" />Desde
              </label>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field w-full" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5 flex items-center gap-1">
                <Calendar className="w-2.5 h-2.5" />Hasta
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

        {error && (
          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span></div>
            <button onClick={() => setError('')} className="text-red-600/60 dark:text-red-400/60 hover:text-red-600 dark:hover:text-red-400 transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {loading && !data && (
          <div className="card py-16 text-center">
            <Loader2 className="w-6 h-6 text-blue-600 dark:text-blue-400 animate-spin mx-auto mb-3" />
            <p className="text-sm text-ink-tertiary">Calculando estado de cambios en el patrimonio...</p>
          </div>
        )}

        {data && (
          <>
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

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Patrimonio al inicio" value={data.opening_total} color="#94a3b8" />
              <Stat label="Variación del período" value={data.closing_total - data.opening_total} color={data.closing_total - data.opening_total >= 0 ? '#22c55e' : '#f87171'} />
              <Stat label="Patrimonio al final" value={data.closing_total} color="#60a5fa" emphasized />
              <div className="card p-4">
                <div className="flex items-center gap-1.5 mb-2">
                  {data.reconciliation.ok
                    ? <CheckCircle2 className="w-3 h-3 text-green-500" />
                    : <AlertTriangle className="w-3 h-3 text-amber-500" />}
                  <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">Cuadre</span>
                </div>
                <div className={`text-sm font-bold ${data.reconciliation.ok ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {data.reconciliation.ok ? 'Cuadra con el mayor' : `Diferencia ${fmtMoney(data.reconciliation.difference)}`}
                </div>
                <div className="text-[10px] text-ink-tertiary mt-0.5">Utilidad del período: {fmtMoney(data.result_breakdown.net)}</div>
              </div>
            </div>

            <div className="card overflow-x-auto">
              <table className="w-full min-w-[860px]">
                <thead>
                  <tr className="text-[10px] uppercase tracking-widest text-ink-tertiary border-b border-edge-subtle">
                    <th className="px-5 py-3 text-left font-semibold">Concepto</th>
                    {cols.map((c) => (
                      <th key={c.key} className="px-3 py-3 text-right font-semibold" title={c.help}>{c.label}</th>
                    ))}
                    <th className="px-5 py-3 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-edge-subtle bg-edge-subtle/50">
                    <td className="px-5 py-3 text-xs font-semibold text-ink-secondary">Saldo al inicio del período</td>
                    {cols.map((c) => <Cell key={c.key} value={data.opening[c.key]} bold />)}
                    <td className="px-5 py-3 text-right font-mono text-sm font-bold tabular-nums text-ink-primary whitespace-nowrap"><Amount value={data.opening_total} /></td>
                  </tr>

                  {data.rows.length === 0 && (
                    <tr className="border-b border-edge-subtle">
                      <td colSpan={cols.length + 2} className="px-5 py-3 text-xs text-ink-tertiary">Sin movimientos en el período.</td>
                    </tr>
                  )}

                  {data.rows.map((r) => {
                    const isOpen = !!open[r.key]
                    return (
                      <Fragment key={r.key}>
                        <tr onClick={() => toggle(r.key)} className="border-b border-edge-subtle hover:bg-edge-subtle transition-colors cursor-pointer" title={r.help}>
                          <td className="px-5 py-2.5 text-sm text-ink-primary">
                            <span className="inline-flex items-center gap-1.5">
                              {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-ink-tertiary" /> : <ChevronRight className="w-3.5 h-3.5 text-ink-tertiary" />}
                              {r.label}
                              <span className="text-[10px] text-ink-tertiary">{r.entries} asiento(s)</span>
                            </span>
                          </td>
                          {cols.map((c) => <Cell key={c.key} value={r.cells[c.key]} />)}
                          <td className="px-5 py-2.5 text-right font-mono text-sm font-semibold tabular-nums text-ink-primary whitespace-nowrap"><Amount value={r.total} /></td>
                        </tr>
                        {isOpen && (
                          <>
                            <tr className="bg-edge-subtle/50">
                              <td colSpan={cols.length + 2} className="px-5 py-1.5 text-[11px] text-ink-tertiary">{r.help}</td>
                            </tr>
                            {r.accounts.map((a) => (
                              <tr key={a.code} className="bg-edge-subtle/50">
                                <td colSpan={cols.length + 1} className="px-9 py-1.5 text-xs text-ink-secondary">
                                  <span className="font-mono text-[11px] text-ink-tertiary mr-2">{a.code}</span>{a.name}
                                </td>
                                <td className="px-5 py-1.5 text-right font-mono text-xs tabular-nums text-ink-secondary whitespace-nowrap"><Amount value={a.amount} /></td>
                              </tr>
                            ))}
                          </>
                        )}
                      </Fragment>
                    )
                  })}

                  <tr className="bg-green-500/10">
                    <td className="px-5 py-4 text-sm font-bold uppercase tracking-widest text-green-600 dark:text-green-400">Saldo al final del período</td>
                    {cols.map((c) => <Cell key={c.key} value={data.closing[c.key]} bold />)}
                    <td className="px-5 py-4 text-right font-mono text-lg font-bold tabular-nums text-green-600 dark:text-green-400 whitespace-nowrap"><Amount value={data.closing_total} /></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="card p-4 text-xs text-ink-secondary">
              <div className="flex items-center gap-1.5 mb-2">
                <Wallet className="w-3 h-3 text-ink-tertiary" />
                <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">Resultado del período</span>
              </div>
              <div className="flex flex-wrap gap-x-8 gap-y-1 font-mono tabular-nums">
                <span>Ingresos: {fmtMoney(data.result_breakdown.income)}</span>
                <span>Costos y gastos: ({fmtMoney(data.result_breakdown.costs_expenses)})</span>
                <span className="font-bold text-ink-primary">Utilidad / pérdida: <Amount value={data.result_breakdown.net} /></span>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}

function Cell({ value, bold }: { value: number; bold?: boolean }) {
  return (
    <td className={`px-3 py-2.5 text-right font-mono text-sm tabular-nums whitespace-nowrap ${bold ? 'font-bold text-ink-primary' : value < 0 ? 'text-red-600 dark:text-red-400' : 'text-ink-secondary'}`}>
      <Amount value={value} />
    </td>
  )
}

function Stat({ label, value, color, emphasized }: { label: string; value: number; color: string; emphasized?: boolean }) {
  return (
    <div className={`card p-4 ${emphasized ? 'border-edge-strong' : ''}`}>
      <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">{label}</span>
      <div className="text-base font-bold tabular-nums mt-2" style={{ color }}><Amount value={value} /></div>
    </div>
  )
}
