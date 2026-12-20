'use client'
import { Fragment, useEffect, useState } from 'react'
import {
  TrendingUp, Calendar, RefreshCw, Loader2, AlertCircle, X, Info, AlertTriangle,
  ChevronRight, ChevronDown,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { reportsApi } from '../api-4d'
import { DownloadPdfButton } from '../components/DownloadPdfButton'
import {
  type IncomeComparative, type BalanceComparative, type CompareValue, type CompareSection,
  fmtMoney, fmtDate,
} from '../types-4d'

type Tab = 'income' | 'balance'
type Mode = 'year' | 'previous' | 'custom'

const iso = (d: Date) => d.toISOString().slice(0, 10)
const parse = (s: string) => new Date(`${s}T00:00:00.000Z`)

function lastYear(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y - 1, m, 0)).getUTCDate()
  return `${y - 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`
}
/** Período inmediatamente anterior, de la misma duración. */
function previousPeriod(from: string, to: string) {
  const days = Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000) + 1
  const pTo = new Date(parse(from).getTime() - 86_400_000)
  const pFrom = new Date(pTo.getTime() - (days - 1) * 86_400_000)
  return { from: iso(pFrom), to: iso(pTo) }
}

const Amount = ({ value }: { value: number }) => (
  <>{Math.abs(value) < 0.005 ? '—' : value < 0 ? `(${fmtMoney(Math.abs(value))})` : fmtMoney(value)}</>
)

function Change({ v, goodWhenUp = true }: { v: CompareValue; goodWhenUp?: boolean }) {
  if (Math.abs(v.change) < 0.005) return <span className="text-ink-tertiary">—</span>
  const up = v.change > 0
  const good = up === goodWhenUp
  const color = good ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
  return (
    <span className={color}>
      {up ? '+' : '−'}{fmtMoney(Math.abs(v.change))}
      <span className="ml-1.5 text-[11px]">{v.change_pct === null ? '(nuevo)' : `(${v.change_pct > 0 ? '+' : ''}${v.change_pct.toFixed(1)}%)`}</span>
    </span>
  )
}

export default function ComparativosPage() {
  const today = new Date()
  const yearStart = iso(new Date(Date.UTC(today.getFullYear(), 0, 1)))
  const todayStr = iso(today)

  const [tab, setTab] = useState<Tab>('income')
  const [from, setFrom] = useState(yearStart)
  const [to, setTo] = useState(todayStr)
  const [asOf, setAsOf] = useState(todayStr)
  const [mode, setMode] = useState<Mode>('year')
  const [cFrom, setCFrom] = useState(lastYear(yearStart))
  const [cTo, setCTo] = useState(lastYear(todayStr))
  const [cAsOf, setCAsOf] = useState(lastYear(todayStr))

  const [inc, setInc] = useState<IncomeComparative | null>(null)
  const [bal, setBal] = useState<BalanceComparative | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})

  // Recalcula las fechas de comparación cuando cambia el modo o el período actual.
  useEffect(() => {
    if (mode === 'year') {
      setCFrom(lastYear(from)); setCTo(lastYear(to)); setCAsOf(lastYear(asOf))
    } else if (mode === 'previous') {
      const p = previousPeriod(from, to)
      setCFrom(p.from); setCTo(p.to)
      // Para el balance: un mes antes... usamos el cierre del período anterior (día previo al inicio).
      setCAsOf(p.to)
    }
  }, [mode, from, to, asOf])

  async function load() {
    setLoading(true)
    setError('')
    try {
      if (tab === 'income') setInc(await reportsApi.incomeComparative(from, to, cFrom, cTo))
      else setBal(await reportsApi.balanceComparative(asOf, cAsOf))
    } catch (e: any) {
      setError(e.message || 'Error al cargar')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, from, to, asOf, cFrom, cTo, cAsOf])

  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }))
  const data = tab === 'income' ? inc : bal
  const warnings = data?.warnings ?? []

  const curLabel = tab === 'income' ? `${fmtDate(from)} – ${fmtDate(to)}` : `al ${fmtDate(asOf)}`
  const prevLabel = tab === 'income' ? `${fmtDate(cFrom)} – ${fmtDate(cTo)}` : `al ${fmtDate(cAsOf)}`

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5">

        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold text-ink-primary">Estados Comparativos</h1>
            </div>
            <p className="text-sm text-ink-tertiary mt-0.5">Compara dos períodos y ve cuánto cambió cada cuenta</p>
          </div>
          <div className="flex items-center gap-2">
            <DownloadPdfButton
              getPdf={() => (tab === 'income' ? reportsApi.incomeComparativePdf(from, to, cFrom, cTo) : reportsApi.balanceComparativePdf(asOf, cAsOf))}
              filename={tab === 'income' ? `resultados-comparativo-${from}_${to}.pdf` : `balance-comparativo-${asOf}.pdf`}
              disabled={!data}
              onError={setError}
            />
            <button onClick={load} disabled={loading} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex gap-2.5 px-4 py-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-ink-secondary">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              <strong>Cómo leerlo:</strong> la columna &quot;Variación&quot; es Actual − Anterior, en dólares y en porcentaje.
              Verde es favorable (más ingresos, menos gastos) y rojo desfavorable. Un &quot;(nuevo)&quot; significa que en el
              período anterior esa cuenta no tenía movimiento, así que el porcentaje no se puede calcular.
            </p>
            <p>
              <strong>Resultados</strong> compara lo vendido y gastado en dos períodos; <strong>Balance</strong> compara lo que
              la empresa tenía y debía en dos fechas. Los números salen de los mismos reportes de Contabilidad.
            </p>
          </div>
        </div>

        <div className="flex gap-1.5">
          {([['income', 'Estado de Resultados'], ['balance', 'Balance General']] as const).map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-lg text-sm border transition-all ${tab === k ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400 font-semibold' : 'bg-edge-subtle border-edge text-ink-secondary hover:text-ink-primary'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="card p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5">Período actual</div>
              {tab === 'income' ? (
                <div className="grid grid-cols-2 gap-2">
                  <DateField label="Desde" value={from} onChange={setFrom} />
                  <DateField label="Hasta" value={to} onChange={setTo} />
                </div>
              ) : (
                <DateField label="Fecha de corte" value={asOf} onChange={setAsOf} />
              )}
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5">Comparar con</div>
              <div className="flex gap-1.5 mb-2 flex-wrap">
                {([['year', 'Mismo período del año anterior'], ['previous', 'Período anterior'], ['custom', 'Personalizado']] as const).map(([k, label]) => (
                  <button key={k} onClick={() => setMode(k)} className={`px-3 py-1.5 rounded-lg text-xs border transition-all ${mode === k ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400 font-semibold' : 'bg-edge-subtle border-edge text-ink-secondary hover:text-ink-primary'}`}>
                    {label}
                  </button>
                ))}
              </div>
              {tab === 'income' ? (
                <div className="grid grid-cols-2 gap-2">
                  <DateField label="Desde" value={cFrom} onChange={(v) => { setMode('custom'); setCFrom(v) }} />
                  <DateField label="Hasta" value={cTo} onChange={(v) => { setMode('custom'); setCTo(v) }} />
                </div>
              ) : (
                <DateField label="Fecha de corte" value={cAsOf} onChange={(v) => { setMode('custom'); setCAsOf(v) }} />
              )}
            </div>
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
            <p className="text-sm text-ink-tertiary">Calculando comparativo...</p>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="space-y-2">
            {warnings.map((w) => (
              <div key={w.code} className="flex gap-2.5 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{w.message}</span>
              </div>
            ))}
          </div>
        )}

        {data && (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-ink-tertiary border-b border-edge-subtle">
                  <th className="px-5 py-3 text-left font-semibold">Concepto</th>
                  <th className="px-3 py-3 text-right font-semibold">Actual<div className="normal-case tracking-normal font-normal">{curLabel}</div></th>
                  <th className="px-3 py-3 text-right font-semibold">Anterior<div className="normal-case tracking-normal font-normal">{prevLabel}</div></th>
                  <th className="px-5 py-3 text-right font-semibold">Variación</th>
                </tr>
              </thead>
              <tbody>
                {tab === 'income' && inc && (
                  <>
                    <Section id="inc" title="Ingresos" s={inc.income} open={open} toggle={toggle} goodWhenUp />
                    <Section id="cogs" title="Costo de ventas" s={inc.cost_of_sales} open={open} toggle={toggle} goodWhenUp={false} />
                    <Total label="Utilidad bruta" v={inc.gross_profit} />
                    <Section id="exp" title="Gastos operativos" s={inc.operating_expenses} open={open} toggle={toggle} goodWhenUp={false} />
                    <Total label="Utilidad / pérdida neta" v={inc.net_income} strong />
                    <tr className="border-t border-edge-subtle">
                      <td className="px-5 py-2.5 text-xs text-ink-secondary">Margen bruto</td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums">{inc.margins.gross.current.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums text-ink-secondary">{inc.margins.gross.previous.toFixed(1)}%</td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs tabular-nums"><Pp v={inc.margins.gross.change_pp} /></td>
                    </tr>
                    <tr className="border-t border-edge-subtle">
                      <td className="px-5 py-2.5 text-xs text-ink-secondary">Margen neto</td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums">{inc.margins.net.current.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums text-ink-secondary">{inc.margins.net.previous.toFixed(1)}%</td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs tabular-nums"><Pp v={inc.margins.net.change_pp} /></td>
                    </tr>
                  </>
                )}
                {tab === 'balance' && bal && (
                  <>
                    <Section id="as" title="Activos" s={bal.assets} open={open} toggle={toggle} goodWhenUp />
                    <Section id="li" title="Pasivos" s={bal.liabilities} open={open} toggle={toggle} goodWhenUp={false} />
                    <Section id="eq" title="Patrimonio" s={bal.equity} open={open} toggle={toggle} goodWhenUp />
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1 flex items-center gap-1">
        <Calendar className="w-2.5 h-2.5" />{label}
      </label>
      <input type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className="field w-full" />
    </div>
  )
}

function Pp({ v }: { v: number }) {
  if (Math.abs(v) < 0.005) return <span className="text-ink-tertiary">—</span>
  return <span className={v > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>{v > 0 ? '+' : '−'}{Math.abs(v).toFixed(1)} pts</span>
}

function Section({ id, title, s, open, toggle, goodWhenUp }: {
  id: string; title: string; s: CompareSection; open: Record<string, boolean>; toggle: (k: string) => void; goodWhenUp: boolean
}) {
  const isOpen = !!open[id]
  return (
    <Fragment>
      <tr onClick={() => toggle(id)} className="border-t border-edge-subtle bg-edge-subtle/60 hover:bg-edge-subtle cursor-pointer">
        <td className="px-5 py-3 text-sm font-semibold text-ink-primary">
          <span className="inline-flex items-center gap-1.5">
            {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-ink-tertiary" /> : <ChevronRight className="w-3.5 h-3.5 text-ink-tertiary" />}
            {title}
            <span className="text-[10px] font-normal text-ink-tertiary">{s.accounts.length} cuenta(s)</span>
          </span>
        </td>
        <td className="px-3 py-3 text-right font-mono text-sm font-bold tabular-nums"><Amount value={s.total.current} /></td>
        <td className="px-3 py-3 text-right font-mono text-sm font-bold tabular-nums text-ink-secondary"><Amount value={s.total.previous} /></td>
        <td className="px-5 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap"><Change v={s.total} goodWhenUp={goodWhenUp} /></td>
      </tr>
      {isOpen && s.accounts.map((a) => (
        <tr key={a.account_id} className="border-t border-edge-subtle">
          <td className="px-9 py-2 text-xs text-ink-secondary"><span className="font-mono text-[11px] text-ink-tertiary mr-2">{a.code}</span>{a.name}</td>
          <td className="px-3 py-2 text-right font-mono text-xs tabular-nums"><Amount value={a.current} /></td>
          <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-ink-secondary"><Amount value={a.previous} /></td>
          <td className="px-5 py-2 text-right font-mono text-xs tabular-nums whitespace-nowrap"><Change v={a} goodWhenUp={goodWhenUp} /></td>
        </tr>
      ))}
      {isOpen && s.accounts.length === 0 && (
        <tr className="border-t border-edge-subtle"><td colSpan={4} className="px-9 py-2 text-xs text-ink-tertiary">Sin movimientos en ninguno de los dos períodos.</td></tr>
      )}
    </Fragment>
  )
}

function Total({ label, v, strong }: { label: string; v: CompareValue; strong?: boolean }) {
  return (
    <tr className={`border-t border-edge-subtle ${strong ? 'bg-green-500/10' : 'bg-blue-500/10'}`}>
      <td className="px-5 py-3 text-sm font-bold uppercase tracking-widest text-ink-primary">{label}</td>
      <td className="px-3 py-3 text-right font-mono text-sm font-bold tabular-nums"><Amount value={v.current} /></td>
      <td className="px-3 py-3 text-right font-mono text-sm font-bold tabular-nums text-ink-secondary"><Amount value={v.previous} /></td>
      <td className="px-5 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap"><Change v={v} /></td>
    </tr>
  )
}
