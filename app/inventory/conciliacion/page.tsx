'use client'
import { useEffect, useState } from 'react'
import { Scale, RefreshCw, Loader2, AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { accountsApi } from '../../contabilidad/cuentas/api'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://d16rb4jhhui7p6.cloudfront.net/api/v1'

interface Category {
  category_id: string | null
  category_name: string
  inventory_account: { id: string; code: string; name: string } | null
  products: number
  physical_value: number
  accounting_balance: number | null
  difference: number | null
}
interface Warning { code: string; message: string; items: string[] }
interface OpeningPlan {
  pending_movements: number
  blocked: boolean
  blocked_reason: string | null
  entries: Array<{ inventory_account: { id: string; code: string; name: string }; categories: string[]; amount: number }>
  total: number
  excess_accounting: Array<{ account: string; amount: number }>
  warning_excess: string | null
}
interface Report {
  generated_at: string
  total_physical_value: number
  total_accounting_balance: number
  categories: Category[]
  warnings: Warning[]
}

const money = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('es-EC', { style: 'currency', currency: 'USD' })

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })
  if (res.status === 401 && typeof window !== 'undefined') {
    localStorage.clear()
    window.location.href = '/login'
    throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  }
  let body: any
  try { body = await res.json() } catch { body = null }
  if (!res.ok) {
    throw new Error((Array.isArray(body?.message) ? body.message[0] : body?.message) || `Error ${res.status}`)
  }
  return (body?.data ?? body) as T
}

const fetchReport = () => fetchJson<Report>('/inventory/cost-reconciliation')

export default function ConciliacionInventarioPage() {
  const [data, setData] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [plan, setPlan] = useState<OpeningPlan | null>(null)
  const [equity, setEquity] = useState<Array<{ id: string; code: string; name: string }>>([])
  const [counterpart, setCounterpart] = useState('')
  const [confirmOpening, setConfirmOpening] = useState(false)
  const [saving, setSaving] = useState(false)
  const [okMsg, setOkMsg] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [rep, pl] = await Promise.all([
        fetchReport(),
        fetchJson<OpeningPlan>('/inventory/cost-reconciliation/opening-balance'),
      ])
      setData(rep)
      setPlan(pl)
      if (pl.entries.length > 0 && equity.length === 0) {
        const accs: any = await accountsApi.list({ account_type: 'EQUITY', only_movement: true })
        const list = (Array.isArray(accs) ? accs : accs?.items ?? accs?.data ?? []) as any[]
        setEquity(list.filter((a) => a.account_type === 'EQUITY' && a.allows_movement && a.is_active))
      }
    }
    catch (e: any) { setError(e?.message || 'No se pudo cargar la conciliación') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function registerOpening() {
    setSaving(true)
    setError('')
    setOkMsg('')
    try {
      const res = await fetchJson<{ generated: Array<{ entry_number: string; amount: number }>; total: number; counterpart: string }>(
        '/inventory/cost-reconciliation/opening-balance',
        { method: 'POST', body: JSON.stringify({ counterpart_account_id: counterpart }) },
      )
      setOkMsg(`Saldo inicial registrado: ${res.generated.map((g) => g.entry_number).join(', ')} por ${money(res.total)} contra ${res.counterpart}.`)
      setConfirmOpening(false)
      setCounterpart('')
      await load()
    } catch (e: any) {
      setError(e?.message || 'No se pudo registrar el saldo inicial')
    } finally {
      setSaving(false)
    }
  }

  const totalDiff = data ? Math.round((data.total_physical_value - data.total_accounting_balance) * 100) / 100 : 0

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <Scale className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold text-ink-primary">Conciliación de inventario</h1>
            </div>
            <p className="text-sm text-ink-tertiary mt-0.5">
              Compara lo que tienes en bodega (valorizado a costo promedio) con lo que dice la contabilidad.
            </p>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Actualizar
          </button>
        </div>

        {error && (
          <div className="card p-4 flex items-start gap-2 text-sm text-red-600 dark:text-red-400">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
          </div>
        )}

        {data && (
          <>
            <div className="card p-4 text-sm text-ink-secondary flex items-start gap-2">
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
              <div>
                Una diferencia es normal mientras tengas stock comprado <strong>antes</strong> de activar el costeo:
                el inventario físico ya tiene valor, pero la contabilidad lo registró como gasto. Esta pantalla muestra la
                diferencia y, cuando corresponde, te deja registrarla como <strong>saldo inicial</strong> (nunca crea cuentas).
                Las ventas nuevas ya descuentan el costo del inventario en el mismo asiento de la venta.
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="card p-4">
                <div className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-2">Inventario físico valorizado</div>
                <div className="text-xl font-bold text-ink-primary tabular-nums">{money(data.total_physical_value)}</div>
              </div>
              <div className="card p-4">
                <div className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-2">Saldo contable de inventario</div>
                <div className="text-xl font-bold text-ink-primary tabular-nums">{money(data.total_accounting_balance)}</div>
              </div>
              <div className="card p-4">
                <div className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-2">Diferencia</div>
                <div className={`text-xl font-bold tabular-nums flex items-center gap-2 ${totalDiff === 0 ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {totalDiff === 0 ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                  {money(totalDiff)}
                </div>
              </div>
            </div>

            {okMsg && (
              <div className="card p-4 flex items-start gap-2 text-sm text-green-700 dark:text-green-400 border-green-500/30">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> {okMsg}
              </div>
            )}

            {plan?.blocked && (
              <div className="card p-4 border-amber-500/30 flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold">{plan.blocked_reason}</div>
                  <Link href="/contabilidad/pendientes" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
                    Ir a Pendientes de contabilizar →
                  </Link>
                </div>
              </div>
            )}

            {plan && !plan.blocked && plan.entries.length > 0 && (
              <div className="card p-4 space-y-3 border-blue-500/30">
                <div className="flex items-start gap-2 text-sm text-ink-secondary">
                  <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <div>
                    <div className="font-semibold text-ink-primary">Registrar saldo inicial de inventario ({money(plan.total)})</div>
                    <p className="mt-1">
                      Tu inventario físico vale más de lo que la contabilidad tiene como inventario. Si esa diferencia es mercadería que ya tenías
                      antes de usar el sistema, se registra con un asiento: <strong>Débito</strong> a la cuenta de inventario y <strong>Crédito</strong> a
                      la cuenta de patrimonio que elijas (normalmente Capital o Utilidades acumuladas). Si la diferencia viene de otra causa
                      (errores de captura, compras no registradas), corrígela primero: este asiento no la repara.
                    </p>
                    <ul className="mt-2 list-disc pl-4 text-xs space-y-0.5">
                      {plan.entries.map((e) => (
                        <li key={e.inventory_account.id}>
                          {e.inventory_account.code} {e.inventory_account.name} ({e.categories.join(', ')}): <strong>{money(e.amount)}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={counterpart}
                    onChange={(e) => setCounterpart(e.target.value)}
                    className="rounded-lg border border-edge bg-surface px-3 py-2 text-sm text-ink-primary min-w-[280px]"
                  >
                    <option value="">Cuenta de patrimonio (contrapartida)…</option>
                    {equity.map((a) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
                  </select>
                  <label className="flex items-center gap-2 text-xs text-ink-secondary">
                    <input type="checkbox" checked={confirmOpening} onChange={(e) => setConfirmOpening(e.target.checked)} />
                    Entiendo que se creará un asiento contable publicado
                  </label>
                  <button
                    onClick={registerOpening}
                    disabled={!counterpart || !confirmOpening || saving}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Registrar saldo inicial
                  </button>
                </div>
              </div>
            )}

            {plan?.warning_excess && (
              <div className="card p-4 border-amber-500/30 text-sm text-amber-700 dark:text-amber-400 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold">{plan.warning_excess}</div>
                  <ul className="mt-1 list-disc pl-4 text-xs text-ink-secondary">
                    {plan.excess_accounting.map((x, i) => <li key={i}>{x.account}: sobran {money(x.amount)} en contabilidad</li>)}
                  </ul>
                </div>
              </div>
            )}

            {data.warnings.length > 0 && (
              <div className="space-y-2">
                {data.warnings.map((w) => (
                  <div key={w.code} className="card p-4 border-amber-500/30">
                    <div className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                      <div>
                        <div className="font-semibold">{w.message}</div>
                        <ul className="mt-1.5 list-disc pl-4 text-xs text-ink-secondary space-y-0.5">
                          {w.items.slice(0, 15).map((it, i) => <li key={i}>{it}</li>)}
                          {w.items.length > 15 && <li>… y {w.items.length - 15} más</li>}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="card overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-ink-tertiary border-b border-edge">
                    <th className="p-3">Categoría</th>
                    <th className="p-3">Cuenta de inventario</th>
                    <th className="p-3 text-right">Productos</th>
                    <th className="p-3 text-right">Físico</th>
                    <th className="p-3 text-right">Contable</th>
                    <th className="p-3 text-right">Diferencia</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categories.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-ink-tertiary">No hay productos con existencias.</td></tr>
                  )}
                  {data.categories.map((c) => (
                    <tr key={c.category_id ?? 'none'} className="border-b border-edge last:border-0">
                      <td className="p-3 text-ink-primary">{c.category_name}</td>
                      <td className="p-3 text-ink-secondary">
                        {c.inventory_account ? `${c.inventory_account.code} ${c.inventory_account.name}` : (
                          <span className="text-amber-600 dark:text-amber-400">Sin cuenta asignada</span>
                        )}
                      </td>
                      <td className="p-3 text-right tabular-nums">{c.products}</td>
                      <td className="p-3 text-right tabular-nums">{money(c.physical_value)}</td>
                      <td className="p-3 text-right tabular-nums">{money(c.accounting_balance)}</td>
                      <td className={`p-3 text-right tabular-nums font-semibold ${c.difference === 0 ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                        {money(c.difference)}
                      </td>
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
