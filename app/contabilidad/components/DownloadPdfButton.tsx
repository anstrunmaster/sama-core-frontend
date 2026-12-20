'use client'
import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'

/**
 * Botón "Descargar PDF" de los reportes: pide el PDF al backend (ya paginado y con el
 * encabezado de la empresa) y lo guarda. Reemplaza al antiguo "Imprimir", que dependía
 * del diálogo del navegador y no respetaba el contenido ni las páginas.
 */
export function DownloadPdfButton({ getPdf, filename, disabled, onError }: {
  getPdf: () => Promise<Blob>
  filename: string
  disabled?: boolean
  onError: (message: string) => void
}) {
  const [loading, setLoading] = useState(false)

  async function download() {
    setLoading(true)
    try {
      const blob = await getPdf()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (e: any) {
      onError(e.message || 'No se pudo generar el PDF')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={download}
      disabled={disabled || loading}
      title="Descarga el reporte en PDF con las fechas que estás viendo"
      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-edge-subtle border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong disabled:opacity-50 transition-all"
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
      Descargar PDF
    </button>
  )
}
