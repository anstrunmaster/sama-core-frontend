'use client'
import { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Wallet, AlertCircle } from 'lucide-react'
import { bankApi } from '../banco/api'
import type { BankAccount } from '../banco/types'
import { BankMovementsTab } from '../banco/components/BankMovementsTab'

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://d16rb4jhhui7p6.cloudfront.net/api/v1'

const money = (v: string | number) =>
  new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(Number(v) || 0)

/**
 * Caja = vista del módulo Banco filtrada a cuentas tipo CASH.
 * Mismos movimientos y asientos que Banco: no hay un segundo modelo.
 * Al entrar garantiza la Caja General (idempotente en backend).
 */
export default function CajaPage() {
  const [refreshKey, setRefreshKey] = useState(0)
  const triggerRefresh = useCallback(() => setRefreshKey((k) => k + 1), [])
  const [cash, setCash] = useState<BankAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [note, setNote] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        let res = await bankApi.listAccounts({ limit: 200, is_active: true })
        let list = (res.data || []).filter((a: BankAccount) => a.type === 'CASH')
        if (list.length === 0) {
          const r = await fetch(`${API_URL}/bank/accounts/ensure-cash`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
          })
          const body = await r.json().catch(() => null)
          const data = body?.data ?? body
          if (data?.reason === 'NO_LEDGER_ACCOUNT') {
            setNote('Tu plan de cuentas no tiene la cuenta 1.01.01.01.01 (Caja General). Cargá el plan de cuentas o creá la caja desde Banco indicando su cuenta contable.')
          }
          res = await bankApi.listAccounts({ limit: 200, is_active: true })
          list = (res.data || []).filter((a: BankAccount) => a.type === 'CASH')
        }
        if (!cancelled) setCash(list)
      } catch {
        if (!cancelled) setCash([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [refreshKey])

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-ink-primary tracking-tight">Caja</h1>
          <p className="text-sm text-ink-tertiary mt-0.5">
            Efectivo de la empresa. Los pagos en efectivo a proveedores se registran desde la compra, eligiendo la caja.
          </p>
        </div>

        {note && (
          <div className="card rounded-xl p-3 flex items-start gap-2 text-xs text-amber-700 dark:text-amber-400">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{note}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {cash.map((c) => (
            <div key={c.id} className="card rounded-2xl p-4">
              <div className="flex items-center gap-2 text-ink-secondary text-xs font-semibold">
                <Wallet className="w-4 h-4 text-emerald-500" />
                {c.name}
              </div>
              <div className={`text-2xl font-bold mt-2 ${Number(c.current_balance) < 0 ? 'text-red-600' : 'text-ink-primary'}`}>
                {money(c.current_balance)}
              </div>
              {Number(c.current_balance) < 0 && (
                <p className="text-[11px] text-red-600 mt-1">Saldo negativo: revisá ingresos de efectivo pendientes de registrar.</p>
              )}
            </div>
          ))}
          {!loading && cash.length === 0 && (
            <div className="card rounded-2xl p-4 text-xs text-ink-tertiary">No hay cajas activas.</div>
          )}
        </div>

        {cash.length > 0 && (
          <BankMovementsTab
            key={cash[0].id}
            accounts={cash}
            defaultAccountId={cash[0].id}
            refreshKey={refreshKey}
            onChange={triggerRefresh}
          />
        )}
      </div>
    </DashboardLayout>
  )
}
