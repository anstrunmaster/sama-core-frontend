'use client'
import { useEffect, useState } from 'react'
import {
  BookOpenText, Calendar, RefreshCw, Loader2, AlertCircle, X, Info, AlertTriangle,
  Printer, Pencil, Save, RotateCcw,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { useAuth } from '@/hooks/useAuth'
import { reportsApi } from '../api-4d'
import { type FinancialNotes, type NoteBlock, fmtMoney, fmtDate } from '../types-4d'

const Amount = ({ value }: { value: number }) => (
  <>{Math.abs(value) < 0.005 ? '—' : value < 0 ? `(${fmtMoney(Math.abs(value))})` : fmtMoney(value)}</>
)

export default function NotasPage() {
  const { user } = useAuth() as { user?: { role?: string } }
  const canEdit = !user?.role || user.role === 'ADMIN'

  const todayStr = new Date().toISOString().slice(0, 10)
  const [asOf, setAsOf] = useState(todayStr)
  const [data, setData] = useState<FinancialNotes | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      setData(await reportsApi.notes(asOf))
    } catch (e: any) {
      setError(e.message || 'Error al cargar')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asOf])

  function startEdit(b: NoteBlock) {
    setEditing(b.key)
    setDraft(b.text)
  }
  async function save(key: string, text: string) {
    setSaving(true)
    setError('')
    try {
      await reportsApi.saveNoteText(key, text)
      setEditing(null)
      await load()
    } catch (e: any) {
      setError(e.message || 'No se pudo guardar el texto')
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="p-6 space-y-5">

        <div className="flex items-center justify-between print:hidden">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <BookOpenText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold text-ink-primary">Notas a los Estados Financieros</h1>
            </div>
            <p className="text-sm text-ink-tertiary mt-0.5">Explicaciones y desglose de las cifras al {fmtDate(asOf)}</p>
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

        <div className="flex gap-2.5 px-4 py-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-ink-secondary print:hidden">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              <strong>Qué son:</strong> las notas acompañan al Balance General y al Estado de Resultados: describen a la
              empresa, explican las políticas contables y desglosan cada rubro por cuenta. Las cifras salen de la contabilidad
              y cada grupo suma exactamente lo que muestra el Balance General.
            </p>
            <p>
              <strong>Qué debes revisar:</strong> los textos de políticas, eventos posteriores y partes relacionadas son
              textos base. {canEdit ? 'Usa "Editar" para ajustarlos con tu contador antes de presentarlos.' : 'Pide a un administrador que los revise y edite antes de presentarlos.'}
            </p>
          </div>
        </div>

        <div className="card p-4 print:hidden">
          <label className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5 flex items-center gap-1">
            <Calendar className="w-2.5 h-2.5" />Fecha de corte
          </label>
          <input type="date" value={asOf} onChange={(e) => e.target.value && setAsOf(e.target.value)} className="field w-full md:w-64" />
        </div>

        {error && (
          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400 print:hidden">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span></div>
            <button onClick={() => setError('')}><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {loading && !data && (
          <div className="card py-16 text-center">
            <Loader2 className="w-6 h-6 text-blue-600 dark:text-blue-400 animate-spin mx-auto mb-3" />
            <p className="text-sm text-ink-tertiary">Armando las notas...</p>
          </div>
        )}

        {data && (
          <>
            {data.warnings.length > 0 && (
              <div className="space-y-2 print:hidden">
                {data.warnings.map((w) => (
                  <div key={w.code} className="flex gap-2.5 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{w.message}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="hidden print:block text-center mb-4">
              <div className="text-base font-bold">{data.company.name}</div>
              <div className="text-xs">RUC {data.company.ruc}</div>
              <div className="text-sm font-semibold mt-1">Notas a los Estados Financieros al {fmtDate(data.as_of)}</div>
              <div className="text-[11px]">(Expresado en dólares de los Estados Unidos de América)</div>
            </div>

            <div className="space-y-4">
              {data.notes.map((n) => (
                <section key={n.key} className="card overflow-hidden break-inside-avoid">
                  <div className="px-5 py-3 border-b border-edge-subtle bg-edge-subtle/50">
                    <h2 className="text-sm font-bold text-ink-primary">Nota {n.number}. {n.title}</h2>
                  </div>
                  <div className="px-5 py-4 space-y-3">
                    {n.blocks.map((b) => (
                      <div key={b.key}>
                        {b.label && (
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-ink-secondary">{b.label}</span>
                            {b.editable && !b.is_custom && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 print:hidden">texto base</span>
                            )}
                            {b.editable && canEdit && editing !== b.key && (
                              <button onClick={() => startEdit(b)} className="ml-auto flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline print:hidden">
                                <Pencil className="w-3 h-3" />Editar
                              </button>
                            )}
                          </div>
                        )}
                        {editing === b.key ? (
                          <div className="space-y-2 print:hidden">
                            <textarea
                              value={draft}
                              onChange={(e) => setDraft(e.target.value)}
                              rows={5}
                              maxLength={4000}
                              className="field w-full text-sm"
                            />
                            <div className="flex items-center gap-2">
                              <button onClick={() => save(b.key, draft)} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500 text-white text-xs font-semibold disabled:opacity-50">
                                <Save className="w-3 h-3" />{saving ? 'Guardando...' : 'Guardar'}
                              </button>
                              <button onClick={() => save(b.key, '')} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-edge-subtle border border-edge text-xs text-ink-secondary hover:text-ink-primary" title="Vuelve al texto base del sistema">
                                <RotateCcw className="w-3 h-3" />Restaurar texto base
                              </button>
                              <button onClick={() => setEditing(null)} className="text-xs text-ink-tertiary hover:text-ink-primary">Cancelar</button>
                              <span className="ml-auto text-[10px] text-ink-tertiary">{draft.length}/4000</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-ink-secondary whitespace-pre-line">{b.text}</p>
                        )}
                      </div>
                    ))}

                    {n.warnings.map((w, i) => (
                      <div key={i} className="flex gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 print:hidden">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /><span>{w}</span>
                      </div>
                    ))}

                    {n.rows.length > 0 && (
                      <table className="w-full">
                        <tbody>
                          {n.rows.map((r, i) => (
                            <tr key={`${r.code}-${i}`} className="border-t border-edge-subtle">
                              <td className={`py-1.5 text-sm ${r.bold ? 'font-semibold text-ink-primary' : 'text-ink-secondary'}`}>
                                {r.code && <span className="font-mono text-[11px] text-ink-tertiary mr-2">{r.code}</span>}{r.name}
                              </td>
                              <td className={`py-1.5 text-right font-mono text-sm tabular-nums whitespace-nowrap ${r.bold ? 'font-semibold text-ink-primary' : ''}`}><Amount value={r.amount} /></td>
                            </tr>
                          ))}
                          {n.total && (
                            <tr className="border-t-2 border-edge">
                              <td className="py-2 text-sm font-bold text-ink-primary">{n.total.label}</td>
                              <td className="py-2 text-right font-mono text-sm font-bold tabular-nums text-ink-primary whitespace-nowrap"><Amount value={n.total.amount} /></td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
