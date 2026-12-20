/**
 * Tipos del módulo de Contabilidad - Fase 4D
 * Balance General + Estado de Resultados + Balanza + Cierre del ejercicio
 */

// ─── Balance General ────────────────────────────────────────────

export interface BalanceLine {
  account_id: string
  code: string
  name: string
  account_type: string
  nature: 'DEBIT' | 'CREDIT'
  balance: number
}

export interface BalanceSheet {
  as_of: string
  assets: {
    accounts: BalanceLine[]
    total: number
  }
  liabilities: {
    accounts: BalanceLine[]
    total: number
  }
  equity: {
    accounts: BalanceLine[]
    current_year_earnings: number
    total: number
  }
  totals: {
    assets: number
    liabilities_and_equity: number
    difference: number
    is_balanced: boolean
  }
}

// ─── Estado de Resultados ───────────────────────────────────────

export interface IncomeStatement {
  period: { from: string; to: string }
  income: { accounts: BalanceLine[]; total: number }
  cost_of_sales: { accounts: BalanceLine[]; total: number }
  gross_profit: number
  gross_margin_pct: number
  operating_expenses: { accounts: BalanceLine[]; total: number }
  net_income: number
  net_margin_pct: number
}

// ─── Balanza de Comprobación ────────────────────────────────────

export interface TrialBalanceRow {
  account_id: string
  code: string
  name: string
  account_type: string
  nature: 'DEBIT' | 'CREDIT'
  total_debit: number
  total_credit: number
  balance: number
}

export interface TrialBalance {
  as_of: string
  rows: TrialBalanceRow[]
  totals: {
    total_debit: number
    total_credit: number
    difference: number
    is_balanced: boolean
  }
}

// ─── Cierre del ejercicio ──────────────────────────────────────

export interface ClosingAccountInfo {
  account_id: string
  code: string
  name: string
  account_type: string
  nature: 'DEBIT' | 'CREDIT'
  total_debit: number
  total_credit: number
  balance: number
}

export interface ClosingStatus {
  year: number
  is_closed: boolean
  closing_entry: {
    id: string
    entry_number: string
    entry_date: string
    status: string
    description: string
    total: number
    posted_at: string | null
  } | null
}

export interface ClosingPreview {
  year: number
  retained_earnings_account: {
    id: string
    code: string
    name: string
    nature: 'DEBIT' | 'CREDIT'
  } | null
  income_accounts: ClosingAccountInfo[]
  expense_accounts: ClosingAccountInfo[]
  totals: {
    total_income: number
    total_expense: number
    net_result: number
    result_type: 'UTILITY' | 'LOSS'
  }
  will_create_lines: number
}

export interface ClosingExecuteResult {
  entry: {
    id: string
    entry_number: string
    entry_date: string
    description: string
    status: string
    total_debit: number | string
    total_credit: number | string
    lines: Array<{
      id: string
      line_number: number
      description: string | null
      debit: number | string
      credit: number | string
      account: {
        id: string
        code: string
        name: string
        nature: 'DEBIT' | 'CREDIT'
      }
    }>
  }
  summary: {
    year: number
    total_income: number
    total_expense: number
    net_result: number
    result_type: 'UTILITY' | 'LOSS'
    lines_count: number
  }
}

// ─── Helpers ────────────────────────────────────────────────────

export function fmtMoney(n: number | string | null | undefined): string {
  const v = typeof n === 'string' ? parseFloat(n) : (n ?? 0)
  if (!Number.isFinite(v)) return '$0.00'
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v as number)
}

export function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return `${n.toFixed(1)}%`
}

/** "2026-12-19" o "2026-12-19T00:00:00.000Z" = fecha contable sin hora: se muestra tal cual (UTC),
 *  si no el navegador en Ecuador (UTC-5) la corre al día anterior. */
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/
const dateTz = (iso: string): { timeZone?: string } => (DATE_ONLY_RE.test(iso) ? { timeZone: 'UTC' } : {})

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric', ...dateTz(iso) })
}

// ─── Estado de Flujo de Efectivo (método directo) ───────────────
export interface CashFlowAccountLine {
  code: string
  name: string
  amount: number
}
export interface CashFlowConcept {
  key: string
  label: string
  help: string
  amount: number
  entries: number
  accounts: CashFlowAccountLine[]
}
export interface CashFlowActivity {
  key: 'OPERATING' | 'INVESTING' | 'FINANCING'
  label: string
  total: number
  concepts: CashFlowConcept[]
}
export interface CashFlowStatement {
  method: 'DIRECT'
  period: { from: string; to: string }
  opening_cash: number
  net_change: number
  closing_cash: number
  reconciliation: { difference: number; ok: boolean }
  activities: CashFlowActivity[]
  cash_accounts: { id: string; code: string; name: string; opening: number; closing: number }[]
  entries_counted: number
  warnings: { code: string; message: string }[]
}

export interface CashFlowIndirectRow {
  key: string
  label: string
  help: string
  amount: number
  accounts: { code: string; name: string; amount: number }[]
}
export interface CashFlowIndirectActivity {
  key: 'OPERATING' | 'INVESTING' | 'FINANCING'
  label: string
  total: number
  sections: { key: string; label: string | null; rows: CashFlowIndirectRow[] }[]
}
export interface CashFlowIndirectStatement {
  method: 'INDIRECT'
  period: { from: string; to: string }
  opening_cash: number
  net_change: number
  closing_cash: number
  reconciliation: { difference: number; ok: boolean }
  net_income: number
  activities: CashFlowIndirectActivity[]
  cash_accounts: { id: string; code: string; name: string; opening: number; closing: number }[]
  warnings: { code: string; message: string }[]
}

export type EquityColumnKey = 'CAPITAL' | 'RESERVES' | 'OCI' | 'RETAINED' | 'RESULT'
export interface EquityRow {
  key: string
  label: string
  help: string
  cells: Record<EquityColumnKey, number>
  total: number
  entries: number
  accounts: { code: string; name: string; amount: number }[]
}
export interface EquityStatement {
  period: { from: string; to: string }
  columns: { key: EquityColumnKey; label: string; help: string }[]
  opening: Record<EquityColumnKey, number>
  opening_total: number
  rows: EquityRow[]
  closing: Record<EquityColumnKey, number>
  closing_total: number
  result_breakdown: { income: number; costs_expenses: number; net: number }
  reconciliation: { expected_total: number; difference: number; ok: boolean }
  warnings: { code: string; message: string }[]
}

export interface CompareValue { current: number; previous: number; change: number; change_pct: number | null }
export interface CompareLine extends CompareValue { account_id: string; code: string; name: string }
export interface CompareSection { accounts: CompareLine[]; total: CompareValue }
export interface IncomeComparative {
  period: { from: string; to: string }
  compare_period: { from: string; to: string }
  income: CompareSection
  cost_of_sales: CompareSection
  gross_profit: CompareValue
  operating_expenses: CompareSection
  net_income: CompareValue
  margins: {
    gross: { current: number; previous: number; change_pp: number }
    net: { current: number; previous: number; change_pp: number }
  }
  warnings: { code: string; message: string }[]
}
export interface BalanceComparative {
  as_of: string
  compare_as_of: string
  assets: CompareSection
  liabilities: CompareSection
  equity: CompareSection
  balanced: { current: boolean; previous: boolean }
  warnings: { code: string; message: string }[]
}

export interface MarginRow {
  key: string
  name: string
  code: string | null
  quantity: number
  revenue: number
  cost: number
  profit: number
  margin_pct: number | null
  share_pct: number | null
  invoices: number
  uncosted_revenue: number
  incomplete: boolean
}
export interface MarginsReport {
  period: { from: string; to: string }
  by_product: MarginRow[]
  by_customer: MarginRow[]
  totals: { revenue: number; cost: number; profit: number; margin_pct: number | null }
  uncosted: { revenue: number; lines: number }
  lines_without_product: number
  unallocated_credit_notes: { amount: number; count: number }
  ledger: { income: number; cost_of_sales: number; income_diff: number; cost_diff: number; ok: boolean }
  warnings: { code: string; message: string }[]
}

export interface NoteBlock { key: string; label: string; text: string; editable: boolean; is_custom: boolean }
export interface NoteRow { code: string; name: string; amount: number; bold?: boolean }
export interface FinancialNote {
  number: number
  key: string
  title: string
  blocks: NoteBlock[]
  rows: NoteRow[]
  total: { label: string; amount: number } | null
  warnings: string[]
}
export interface FinancialNotes {
  as_of: string
  period: { from: string; to: string }
  company: { name: string; ruc: string }
  balanced: boolean
  notes: FinancialNote[]
  warnings: { code: string; message: string }[]
  editable_texts: { key: string; label: string; default: string }[]
}
