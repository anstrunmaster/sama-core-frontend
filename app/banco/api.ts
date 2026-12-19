/**
 * Helpers HTTP centralizados para el módulo Banco.
 *
 * Reusa el patrón del resto del proyecto:
 *   - Lee el token del localStorage (_at o accessToken)
 *   - URL configurable via NEXT_PUBLIC_API_URL
 *   - Devuelve directamente el `.data` (TransformInterceptor del backend)
 */

import type { BankOpeningPlan } from './types'

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://d16rb4jhhui7p6.cloudfront.net/api/v1'

export class ApiError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message)
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  })

  // Sesión vencida: en vez de mostrar "Token inválido o expirado", llevar al login
  if (res.status === 401 && typeof window !== 'undefined') {
    localStorage.clear()
    window.location.href = '/login'
    throw new ApiError('Tu sesión expiró. Vuelve a iniciar sesión.', 401)
  }
  let body: any
  try { body = await res.json() } catch { body = null }

  if (!res.ok) {
    const msg =
      (Array.isArray(body?.message) ? body.message[0] : body?.message) ||
      body?.error ||
      `Error ${res.status}`
    throw new ApiError(msg, res.status)
  }

  // El backend envuelve todo en { success, data, timestamp }
  return (body?.data ?? body) as T
}

export const bankApi = {
  // Cuentas
  listAccounts: (params?: Record<string, any>) => {
    const q = new URLSearchParams(
      Object.entries(params || {}).reduce((acc, [k, v]) => {
        if (v !== undefined && v !== null && v !== '') acc[k] = String(v)
        return acc
      }, {} as Record<string, string>),
    ).toString()
    return request<any>(`/bank/accounts${q ? `?${q}` : ''}`)
  },
  createAccount: (data: any) =>
    request<any>('/bank/accounts', { method: 'POST', body: JSON.stringify(data) }),
  updateAccount: (id: string, data: any) =>
    request<any>(`/bank/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  archiveAccount: (id: string) =>
    request<void>(`/bank/accounts/${id}`, { method: 'DELETE' }),

  // Movimientos
  listMovements: (params?: Record<string, any>) => {
    const q = new URLSearchParams(
      Object.entries(params || {}).reduce((acc, [k, v]) => {
        if (v !== undefined && v !== null && v !== '') acc[k] = String(v)
        return acc
      }, {} as Record<string, string>),
    ).toString()
    return request<any>(`/bank/movements${q ? `?${q}` : ''}`)
  },
  createMovement: (accountId: string, data: any) =>
    request<any>(`/bank/accounts/${accountId}/movements`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateMovement: (id: string, data: any) =>
    request<any>(`/bank/movements/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteMovement: (id: string) =>
    request<void>(`/bank/movements/${id}`, { method: 'DELETE' }),

  // Conciliación
  reconcileMovement: (id: string, invoiceId: string) =>
    request<any>(`/bank/movements/${id}/reconcile`, {
      method: 'POST',
      body: JSON.stringify({ invoice_id: invoiceId }),
    }),
  ignoreMovement: (id: string) =>
    request<any>(`/bank/movements/${id}/ignore`, { method: 'POST' }),
  listReconcilableInvoices: () =>
    request<any[]>('/bank/reconcilable-invoices'),
  listReconcilablePurchases: () =>
    request<any[]>('/purchases?status=REGISTERED&limit=200'),

    // Anticipos
  createAdvance: (data: any) =>
    request<any>('/bank/advances', { method: 'POST', body: JSON.stringify(data) }),
  listAdvances: (params?: Record<string, any>) => {
    const q = new URLSearchParams(
      Object.entries(params || {}).reduce((acc, [k, v]) => {
        if (v !== undefined && v !== null && v !== '') acc[k] = String(v)
        return acc
      }, {} as Record<string, string>),
    ).toString()
    return request<any>(`/bank/advances${q ? `?${q}` : ''}`)
  },

  nextAdvanceNumber: () => request<{ number: string }>('/bank/advances/next-number'),

  /** Recibo de anticipo (PDF). Devuelve el blob para descargar o abrir. */
  advanceReceiptPdf: async (id: string): Promise<Blob> => {
    const res = await fetch(`${API_URL}/bank/advances/${id}/pdf`, { credentials: 'include' })
    if (!res.ok) throw new ApiError('No se pudo generar el recibo', res.status)
    return res.blob()
  },

  /** Movimientos ya registrados que pueden convertirse en anticipo (sin duplicarlos). */
  listAdvanceCandidates: (type: 'CUSTOMER' | 'SUPPLIER', search?: string) => {
    const q = new URLSearchParams({ type })
    if (search?.trim()) q.set('search', search.trim())
    return request<any>(`/bank/advances/candidate-movements?${q}`)
  },

  /** Envía por correo el recibo de un anticipo de cliente. */
  sendAdvanceReceiptEmail: (id: string) =>
    request<{ sent: boolean; email: string; number: string }>(`/bank/advances/${id}/email`, { method: 'POST' }),

  // Listas para el formulario de anticipos
  // Aplicación de anticipos a facturas (crédito del cliente)
  getCustomerAdvanceCredit: (customerId: string) =>
    request<{ total_available: number; advances: Array<{
      id: string; number: string | null; concept: string | null
      quotation_id: string | null; quotation_number: string | null
      original_amount: number; applied_amount: number; available_balance: number; created_at: string
    }> }>(`/bank/advances/customer-credit/${customerId}`),
  applyAdvance: (data: { advance_id: string; invoice_id: string; amount?: number }) =>
    request<{
      application_id: string; advance_number: string | null; invoice_number: string
      amount: number; advance_status: string; advance_remaining: number; invoice_balance_after: number
    }>('/bank/advances/apply', { method: 'POST', body: JSON.stringify(data) }),
  reverseAdvanceApplication: (applicationId: string, reason?: string) =>
    request<{ reversed: boolean }>(`/bank/advances/applications/${applicationId}/reverse`, {
      method: 'POST', body: JSON.stringify({ reason }),
    }),

  listCustomersForAdvance: () => request<any>('/customers?limit=500'),
  listSuppliersForAdvance: () => request<any>('/suppliers?limit=500'),
  listQuotationsForAdvance: () => request<any>('/quotations?limit=100'),

  // Resumen
  getSummary: () => request<any>('/bank/summary'),

  // Conciliación con contabilidad (saldo inicial de bancos)
  getOpeningBalancePlan: () => request<BankOpeningPlan>('/bank/reconciliation/opening-balance'),
  registerOpeningBalance: (counterpart_account_id: string) =>
    request<{ generated: Array<{ entry_number: string; amount: number; account: string }>; total: number; counterpart: string }>(
      '/bank/reconciliation/opening-balance',
      { method: 'POST', body: JSON.stringify({ counterpart_account_id }) },
    ),
}

export function fmtMoney(value: number | string, currency = 'USD') {
  const n = typeof value === 'string' ? parseFloat(value) : value
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(n)
}

export function fmtDate(iso: string) {
  // Las fechas sin hora llegan como medianoche UTC ('2026-12-19T00:00:00.000Z'); en Guayaquil (UTC-5)
  // new Date() las mostraba un día antes. Si es medianoche UTC exacta, se formatea sin zona horaria.
  const dateOnly = /^(\d{4}-\d{2}-\d{2})(T00:00:00(\.0+)?Z)?$/.exec(iso || '')
  const d = dateOnly ? new Date(`${dateOnly[1]}T12:00:00`) : new Date(iso)
  return d.toLocaleDateString('es-EC', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}
