'use client'
import { useCallback, useEffect, useState } from 'react'
import { Scale, Loader2, AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { bankApi, fmtMoney } from '../api'
import type { BankOpeningPlan } from '../types'
import { accountsApi } from '../../contabilidad/cuentas/api'

interface Props {
  refreshKey: number
  onChange: () => void
}

/**
 * Conciliación Banco vs contabilidad.
 * Compara el saldo del módulo Banco con el saldo contable de la cuenta de bancos y,
 * cuando la diferencia son saldos iniciales que nunca se contabilizaron, permite registrarlos
 * contra una cuenta de Patrimonio (no afecta la utilidad).
 */
export function LedgerReconciliationCard({ refreshKey, onChange }: Props) {
  const [plan, setPlan] = useState<BankOpeningPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [okMsg, setOkMsg] = useState('')
  const [equity, setEquity] = useState<Array<{ id: string; code: string; name: string }>>([])
  const [counterpart, setCounterpart] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const p = await bankApi.getOpeningBalancePlan()
      setPlan(p)
      if (p.entries_count > 0 && equity.length === 0) {
        const accs: any = await accountsApi.list({ account_type: 'EQUITY', only_movement: true })
        const list = (Array.isArray(accs) ? accs : accs?.items ?? accs?.data ?? []) as any[]
        setEquity(list.filter((a) => a.account_type === 'EQUITY' && a.allows_movement && a.is_active))
      }
    } catch (e: any) {
      setError(e?.message || 'No se pudo cargar la conciliación con contabilidad')
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  async function register() {
    setSaving(true)
    setError('')
    setOkMsg('')
    try {
      const res = await bankApi.registerOpeningBalance(counterpart)
      setOkMsg(`Saldo inicial registrado: ${res.generated.map((g) => g.entry_number).join(', ')} por ${fmtMoney(res.total)} contra ${res.counterpart}.`)
      setConfirm(false)
      setCounterpart('')
      onChange()
      await load()
    } catch (e: any) {
      setError(e?.message || 'No se pudo registrar el saldo inicial')
    } finally {
      setSaving(false)
    }
  }

  if (loading && !plan) {
    return (
      <div className="card p-4 flex items-center gap-2 text-sm text-ink-tertiary">
        <Loader2 className="w-4 h-4 animate-spin" /> Comparando Banco con contabilidad...
      </div>
    )
  }
  if (!plan) return error ? <div className="card p-4 text-sm text-red-600 dark:text-red-400">{error}</div> : null

  const allMatch = plan.groups.length > 0 && plan.groups.every((g) => Math.abs(g.difference) < 0.01) && plan.warnings.length === 0

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-start gap-2">
        <Scale className="w-4 h-4 mt-0.5 text-blue-600 dark:text-blue-400 shrink-0" />
        <div>
          <div className="text-sm font-semibold text-ink-primary">Banco vs contabilidad</div>
          <p className="text-xs text-ink-tertiary mt-0.5">
            Compara el saldo que muestra este módulo con el saldo de la cuenta de bancos en el libro mayor. Si no coinciden, los
            Estados Financieros (Balance y Flujo de Efectivo) no reflejan tu dinero real.
          </p>
        </div>
      </div>

      {error && <div className="text-sm text-red-600 dark:text-red-400">{error}</div>}
      {okMsg && (
        <div className="flex items-start gap-2 text-sm text-green-700 dark:text-green-400">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> {okMsg}
        </div>
      )}

      {plan.groups.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-widest text-ink-tertiary">
                <th className="py-1.5 pr-3 text-left font-semibold">Cuenta contable</th>
                <th className="py-1.5 px-3 text-right font-semibold">Saldo en Banco</th>
                <th className="py-1.5 px-3 text-right font-semibold">Saldo contable</th>
                <th className="py-1.5 pl-3 text-right font-semibold">Diferencia</th>
              </tr>
            </thead>
            <tbody>
              {plan.groups.map((g) => (
                <tr key={g.ledger_account.id} className="border-t border-edge-subtle">
                  <td className="py-2 pr-3 text-ink-primary">
                    <span className="font-mono text-[11px] text-ink-tertiary mr-2">{g.ledger_account.code}</span>{g.ledger_account.name}
                    <div className="text-[11px] text-ink-tertiary">{g.bank_accounts.map((b) => b.name).join(' · ')}</div>
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtMoney(g.bank_balance)}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtMoney(g.ledger_balance)}</td>
                  <td className={`py-2 pl-3 text-right font-mono tabular-nums font-semibold ${Math.abs(g.difference) < 0.01 ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {fmtMoney(g.difference)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {allMatch && (
        <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
          <CheckCircle2 className="w-4 h-4" /> El Banco y la contabilidad coinciden.
        </div>
      )}

      {plan.blocked && (
        <div className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="font-semibold">{plan.blocked_reason}</span>
        </div>
      )}

      {plan.warnings.map((w, i) => (
        <div key={i} className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> <span>{w.message}</span>
        </div>
      ))}

      {!plan.blocked && plan.entries_count > 0 && (
        <div className="border-t border-edge-subtle pt-3 space-y-3">
          <div className="flex items-start gap-2 text-sm text-ink-secondary">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <div>
              <div className="font-semibold text-ink-primary">Registrar saldo inicial de bancos ({fmtMoney(plan.total)})</div>
              <p className="mt-1">
                La diferencia son saldos que tenías en tus cuentas antes de usar el sistema y que nunca se contabilizaron. Se registra con un
                asiento: <strong>Débito</strong> a la cuenta de bancos y <strong>Crédito</strong> a la cuenta de patrimonio que elijas
                (normalmente Capital o Utilidades acumuladas). <strong>No afecta tu utilidad.</strong> Si la diferencia tiene otro origen
                (por ejemplo un movimiento mal registrado), corrígelo primero: este asiento no lo repara.
              </p>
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
              <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
              Entiendo que se creará un asiento contable publicado
            </label>
            <button
              onClick={register}
              disabled={!counterpart || !confirm || saving}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Registrar saldo inicial
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
