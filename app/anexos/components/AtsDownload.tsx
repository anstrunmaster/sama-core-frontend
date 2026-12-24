'use client'
import { useEffect, useState } from 'react'
import {
  Download, CheckCircle2, AlertCircle, AlertTriangle, FileCode, Info, RefreshCw,
} from 'lucide-react'
import { taxReportsApi, fmtMoney } from '../api'
import { periodLabel, type AtsPreview, type TaxPeriod } from '../types'

interface Props {
  period: TaxPeriod
}

/**
 * ATS en dos pasos: 1) revisar la matriz de lo que se va a reportar
 * (ventas, compras, alertas y conciliación con el 104); 2) descargar el XML.
 */
export function AtsDownload({ period }: Props) {
  const [preview, setPreview] = useState<AtsPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [success, setSuccess] = useState<{ filename: string; size: number } | null>(null)
  const [error, setError] = useState('')
  const [forced, setForced] = useState(false)

  const load = () => {
    setLoading(true)
    setLoadError('')
    setSuccess(null)
    setForced(false)
    taxReportsApi
      .atsPreview(period)
      .then(setPreview)
      .catch((e) => setLoadError(e.message || 'No se pudo cargar la revisión del ATS'))
      .finally(() => setLoading(false))
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [period.year, period.month])

  const handleDownload = async () => {
    setDownloading(true)
    setError('')
    setSuccess(null)
    try {
      setSuccess(await taxReportsApi.downloadAts(period))
    } catch (e: any) {
      setError(e.message || 'Error al generar el ATS')
    } finally {
      setDownloading(false)
    }
  }

  const errors = preview?.checks.filter((c) => c.level === 'error') ?? []
  const warnings = preview?.checks.filter((c) => c.level === 'warning') ?? []
  const canDownload = !!preview && (preview.ready || forced)

  return (
    <div className="space-y-4">
      <div className="card rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-muted flex items-center justify-center flex-shrink-0">
            <FileCode className="w-6 h-6 text-blue" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-ink-primary mb-1">
              Anexo Transaccional Simplificado (ATS)
            </h2>
            <p className="text-sm text-ink-tertiary">
              Revisá lo que se va a reportar de{' '}
              <strong className="text-ink-primary">{periodLabel(period)}</strong> y, si todo está bien,
              descargá el XML para el SRI. Incluye ventas, notas de crédito, compras y retenciones.
            </p>
          </div>
          <button onClick={load} className="btn btn-ghost" title="Volver a calcular">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {loading && !preview && <div className="card rounded-2xl p-6 text-sm text-ink-tertiary">Revisando el período…</div>}

      {preview && (
        <>
          {/* Estado general */}
          <div className={`card rounded-2xl p-4 border ${preview.ready ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'}`}>
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              {preview.ready
                ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                : <AlertCircle className="w-4 h-4 text-red-500" />}
              {preview.ready
                ? 'Listo para generar'
                : `Hay ${errors.length} error(es) que conviene corregir antes de generar`}
              {warnings.length > 0 && <span className="text-xs font-normal text-amber-600">· {warnings.length} advertencia(s)</span>}
            </div>
            {preview.checks.filter((c) => c.level !== 'ok').length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {preview.checks.filter((c) => c.level !== 'ok').map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-ink-secondary">
                    {c.level === 'error'
                      ? <AlertCircle className="w-3.5 h-3.5 mt-0.5 text-red-500 flex-shrink-0" />
                      : <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-500 flex-shrink-0" />}
                    <span>{c.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Resumen */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Facturas emitidas" value={String(preview.summary.facturas)} />
            <Stat label="Notas de crédito" value={String(preview.summary.notas_credito)} />
            <Stat label="Compras" value={String(preview.summary.compras)} />
            <Stat label="Retenciones emitidas" value={String(preview.summary.retenciones_emitidas)} />
            <Stat label="Ventas netas (base)" value={fmtMoney(preview.summary.ventas_netas)} />
            <Stat label="IVA en ventas (neto)" value={fmtMoney(preview.summary.iva_ventas_neto)} />
            <Stat label="Compras (base)" value={fmtMoney(preview.summary.bases_compras)} />
            <Stat label="IVA en compras" value={fmtMoney(preview.summary.iva_compras)} />
          </div>

          {/* Conciliación con el 104 */}
          <Section title="Conciliación con el Formulario 104" hint="El ATS y el 104 deben decir lo mismo.">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-ink-tertiary">
                  <th className="py-1.5">Concepto</th><th className="text-right">ATS</th>
                  <th className="text-right">Form. 104</th><th className="text-right">Diferencia</th><th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {preview.reconciliation.map((r) => (
                  <tr key={r.concept} className="border-t border-line">
                    <td className="py-1.5 text-ink-secondary">{r.concept}</td>
                    <td className="text-right font-mono">{fmtMoney(r.ats)}</td>
                    <td className="text-right font-mono">{fmtMoney(r.f104)}</td>
                    <td className="text-right font-mono">{fmtMoney(r.diff)}</td>
                    <td className="text-right">
                      {r.ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 inline" /> : <AlertCircle className="w-3.5 h-3.5 text-red-500 inline" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          {/* Ventas */}
          <Section
            title="Ventas que irán en el ATS"
            hint="El SRI pide una fila por cliente y tipo de comprobante (varias facturas del mismo cliente se suman). Las notas de crédito restan."
          >
            {preview.ventas.length === 0 ? (
              <p className="text-xs text-ink-tertiary">Sin ventas en el período.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-ink-tertiary">
                      <th className="py-1.5">Cliente</th><th>Comprobante</th><th className="text-right"># Docs</th>
                      <th className="text-right">Base 0%</th><th className="text-right">Base gravada</th>
                      <th className="text-right">No objeto</th><th className="text-right">IVA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.ventas.map((v, i) => (
                      <tr key={i} className="border-t border-line">
                        <td className="py-1.5 font-mono">{v.cliente}</td>
                        <td className={v.signo < 0 ? 'text-red-600' : ''}>{v.tipo_label}</td>
                        <td className="text-right">{v.comprobantes}</td>
                        <td className="text-right font-mono">{fmtMoney(v.signo * v.base_0)}</td>
                        <td className="text-right font-mono">{fmtMoney(v.signo * v.base_gravada)}</td>
                        <td className="text-right font-mono">{fmtMoney(v.signo * v.no_objeto)}</td>
                        <td className="text-right font-mono">{fmtMoney(v.signo * v.iva)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          {/* Compras */}
          <Section title="Compras que irán en el ATS" hint="Una fila por documento. Sin retención se reporta con el concepto 332 (no sujeto a retención).">
            {preview.compras.length === 0 ? (
              <p className="text-xs text-ink-tertiary">Sin compras en el período.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-ink-tertiary">
                      <th className="py-1.5">Proveedor</th><th>Documento</th><th>Fecha</th>
                      <th className="text-right">Base 0%</th><th className="text-right">Base gravada</th>
                      <th className="text-right">IVA</th><th className="text-right">Ret. renta</th><th>Retención electrónica</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.compras.map((c, i) => (
                      <tr key={i} className="border-t border-line">
                        <td className="py-1.5">
                          <div className="font-mono">{c.proveedor}</div>
                          <div className="text-ink-tertiary">{c.proveedor_nombre}</div>
                        </td>
                        <td>{c.tipo_label} <span className="font-mono">{c.documento}</span></td>
                        <td>{c.fecha_emision}</td>
                        <td className="text-right font-mono">{fmtMoney(c.base_0)}</td>
                        <td className="text-right font-mono">{fmtMoney(c.base_gravada)}</td>
                        <td className="text-right font-mono">{fmtMoney(c.iva)}</td>
                        <td className="text-right font-mono">{fmtMoney(c.retencion_renta)}</td>
                        <td>{c.con_retencion_electronica ? 'Sí' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          {/* Descarga */}
          <div className="card rounded-2xl p-6">
            {error && (
              <div className="mb-4 flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="mb-4 flex items-start gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-emerald-500" />
                <div>
                  <div className="text-emerald-700 dark:text-emerald-400 font-semibold">Archivo descargado</div>
                  <div className="text-ink-tertiary font-mono mt-0.5">{success.filename} · {(success.size / 1024).toFixed(1)} KB</div>
                </div>
              </div>
            )}
            <button onClick={handleDownload} disabled={downloading || !canDownload} className="btn btn-primary w-full justify-center">
              <Download className="w-4 h-4" />
              {downloading ? 'Generando XML...' : 'Descargar XML del ATS'}
            </button>
            {!preview.ready && !forced && (
              <button onClick={() => setForced(true)} className="mt-2 w-full text-xs text-ink-tertiary hover:underline">
                Descargar de todos modos (bajo mi responsabilidad)
              </button>
            )}
          </div>

          {/* Cómo subirlo */}
          <div className="card rounded-xl p-4 bg-blue-500/5 border-blue-500/20">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-blue mt-0.5 flex-shrink-0" />
              <div className="text-[11px] text-ink-secondary leading-relaxed space-y-1">
                <p className="font-semibold text-ink-primary text-xs mb-1">Cómo presentarlo al SRI</p>
                <p>1. Descargá el XML. 2. Cargalo en el programa ATS (DIMM) que publica el SRI en “Formularios e instructivos”, que lo valida. 3. Corregí lo que indique y enviá desde SRI en línea.</p>
                <p>Se presenta mensualmente, a mes subsiguiente, según el noveno dígito del RUC. Los RIMPE presentan semestralmente.</p>
                <p className="italic">No incluye exportaciones, pagos al exterior ni comprobantes anulados (el sistema corrige con notas de crédito).</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card rounded-xl p-3">
      <div className="text-[11px] text-ink-tertiary">{label}</div>
      <div className="text-sm font-semibold text-ink-primary mt-0.5">{value}</div>
    </div>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="card rounded-2xl p-5">
      <h3 className="text-sm font-semibold text-ink-primary">{title}</h3>
      {hint && <p className="text-[11px] text-ink-tertiary mb-3">{hint}</p>}
      {children}
    </div>
  )
}
