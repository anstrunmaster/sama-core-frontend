import type {
  BalanceSheet,
  ClosingExecuteResult,
  ClosingPreview,
  ClosingStatus,
  CashFlowStatement,
  CashFlowIndirectStatement,
  EquityStatement,
  IncomeComparative,
  BalanceComparative,
  MarginsReport,
  FinancialNotes,
  IncomeStatement,
  TrialBalance,
} from './types-4d'

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://d16rb4jhhui7p6.cloudfront.net/api/v1'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })

  if (res.status === 401) {
    if (typeof window !== 'undefined') {
      localStorage.clear()
      window.location.href = '/login'
    }
    throw new Error('No autorizado')
  }

  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const msg =
      body?.message ||
      body?.error ||
      (Array.isArray(body?.errors) ? body.errors.join('. ') : null) ||
      `Error ${res.status}`
    throw new Error(Array.isArray(msg) ? msg.join('. ') : msg)
  }

  return (body?.data ?? body) as T
}

/** Descarga un PDF generado por el backend. Devuelve el blob para guardarlo. */
async function pdfRequest(path: string, params: Record<string, string | undefined>): Promise<Blob> {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v)
  const res = await fetch(`${API_URL}${path}?${qs}`, { credentials: 'include' })
  if (res.status === 401) {
    if (typeof window !== 'undefined') {
      localStorage.clear()
      window.location.href = '/login'
    }
    throw new Error('No autorizado')
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.message || `No se pudo generar el PDF (error ${res.status})`)
  }
  return res.blob()
}

export const reportsApi = {
  balanceSheet: (asOf?: string): Promise<BalanceSheet> => {
    const q = asOf ? `?as_of=${asOf}` : ''
    return request(`/accounting/reports/balance-sheet${q}`)
  },
  incomeStatement: (from?: string, to?: string): Promise<IncomeStatement> => {
    const qs = new URLSearchParams()
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    const q = qs.toString()
    return request(`/accounting/reports/income-statement${q ? `?${q}` : ''}`)
  },
  cashFlow: (from?: string, to?: string): Promise<CashFlowStatement> => {
    const qs = new URLSearchParams()
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    const q = qs.toString()
    return request(`/accounting/reports/cash-flow${q ? `?${q}` : ''}`)
  },
  /** PDF paginado del flujo de efectivo (lo genera el backend). */
  cashFlowPdf: (method: 'DIRECT' | 'INDIRECT', from?: string, to?: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/cash-flow/pdf', { method, from, to }),
  /** PDF del Balance General a la fecha de corte. */
  balanceSheetPdf: (asOf?: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/balance-sheet/pdf', { as_of: asOf }),
  /** PDF del Estado de Resultados del período. */
  incomeStatementPdf: (from?: string, to?: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/income-statement/pdf', { from, to }),
  /** PDF del Estado de Cambios en el Patrimonio (hoja horizontal). */
  equityChangesPdf: (from?: string, to?: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/equity-changes/pdf', { from, to }),
  /** PDF de las Notas a los Estados Financieros. */
  notesPdf: (asOf?: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/notes/pdf', { as_of: asOf }),
  /** PDF de la Balanza de Comprobación. */
  trialBalancePdf: (asOf?: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/trial-balance/pdf', { as_of: asOf }),
  cashFlowIndirect: (from?: string, to?: string): Promise<CashFlowIndirectStatement> => {
    const qs = new URLSearchParams()
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    const q = qs.toString()
    return request(`/accounting/reports/cash-flow-indirect${q ? `?${q}` : ''}`)
  },
  equityChanges: (from?: string, to?: string): Promise<EquityStatement> => {
    const qs = new URLSearchParams()
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    const q = qs.toString()
    return request(`/accounting/reports/equity-changes${q ? `?${q}` : ''}`)
  },
  incomeComparative: (from: string, to: string, cFrom: string, cTo: string): Promise<IncomeComparative> => {
    const qs = new URLSearchParams({ from, to, compare_from: cFrom, compare_to: cTo })
    return request(`/accounting/reports/comparative/income-statement?${qs.toString()}`)
  },
  balanceComparative: (asOf: string, cAsOf: string): Promise<BalanceComparative> => {
    const qs = new URLSearchParams({ as_of: asOf, compare_as_of: cAsOf })
    return request(`/accounting/reports/comparative/balance-sheet?${qs.toString()}`)
  },
  /** PDF del Estado de Resultados comparativo (hoja horizontal). */
  incomeComparativePdf: (from: string, to: string, cFrom: string, cTo: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/comparative/income-statement/pdf', { from, to, compare_from: cFrom, compare_to: cTo }),
  /** PDF del Balance General comparativo (hoja horizontal). */
  balanceComparativePdf: (asOf: string, cAsOf: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/comparative/balance-sheet/pdf', { as_of: asOf, compare_as_of: cAsOf }),
  /** PDF de márgenes por producto y cliente (hoja horizontal). */
  marginsPdf: (from?: string, to?: string): Promise<Blob> =>
    pdfRequest('/accounting/reports/margins/pdf', { from, to }),
  margins: (from?: string, to?: string): Promise<MarginsReport> => {
    const qs = new URLSearchParams()
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    const q = qs.toString()
    return request(`/accounting/reports/margins${q ? `?${q}` : ''}`)
  },
  notes: (asOf?: string): Promise<FinancialNotes> => {
    const q = asOf ? `?as_of=${asOf}` : ''
    return request(`/accounting/reports/notes${q}`)
  },
  saveNoteText: (key: string, text: string): Promise<{ key: string; is_custom: boolean; text: string }> =>
    request(`/accounting/reports/notes/texts/${key}`, { method: 'PUT', body: JSON.stringify({ text }) }),
  trialBalance: (asOf?: string): Promise<TrialBalance> => {
    const q = asOf ? `?as_of=${asOf}` : ''
    return request(`/accounting/reports/trial-balance${q}`)
  },
}

export const closingApi = {
  status: (year: number): Promise<ClosingStatus> =>
    request(`/accounting/closing/status?year=${year}`),
  preview: (year: number): Promise<ClosingPreview> =>
    request(`/accounting/closing/preview?year=${year}`),
  execute: (
    year: number,
    closingDate?: string,
    description?: string,
  ): Promise<ClosingExecuteResult> =>
    request('/accounting/closing/execute', {
      method: 'POST',
      body: JSON.stringify({
        year,
        closing_date: closingDate,
        description,
      }),
    }),
}
