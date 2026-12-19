'use client'
import { useEffect, useState } from 'react'
import { Package, X, Search, Info } from 'lucide-react'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://d16rb4jhhui7p6.cloudfront.net/api/v1'

export interface PickedProduct { id: string; code: string; name: string }

interface Props {
  productId?: string
  /** Texto a mostrar cuando la línea ya está ligada (código — nombre). */
  label?: string
  onSelect: (product: PickedProduct | null) => void
  /** Textos propios (p. ej. notas de crédito). Si se omiten se usan los de compras. */
  placeholder?: string
  hint?: string
}

/**
 * Liga una línea de compra manual a un producto del catálogo.
 * Sin producto ligado la compra NO mueve inventario ni actualiza el costo promedio.
 */
export function LineProductPicker({ productId, label, onSelect, placeholder, hint }: Props) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<PickedProduct[]>([])
  const [open, setOpen] = useState(false)
  const [selectedLabel, setSelectedLabel] = useState(label ?? '')

  useEffect(() => { if (label) setSelectedLabel(label) }, [label])

  useEffect(() => {
    if (!q.trim()) { setResults([]); return }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/products?search=${encodeURIComponent(q)}&limit=8`, { credentials: 'include' })
        const data = await res.json()
        const payload = data.data ?? data
        const items = Array.isArray(payload.items) ? payload.items : Array.isArray(payload) ? payload : []
        setResults(items.map((p: any) => ({ id: p.id, code: p.code, name: p.name })))
      } catch { setResults([]) }
    }, 300)
    return () => clearTimeout(t)
  }, [q])

  if (productId) {
    return (
      <div className="flex items-center gap-2 mt-1 text-xs">
        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 font-medium">
          <Package className="w-3 h-3" />
          {selectedLabel || 'Producto del catálogo'}
        </span>
        <button
          type="button"
          onClick={() => { setSelectedLabel(''); onSelect(null) }}
          className="p-1 rounded text-ink-tertiary hover:text-red-500"
          title="Quitar producto"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    )
  }

  return (
    <div className="relative mt-1">
      <div className="relative">
        <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-ink-tertiary" />
        <input
          type="text"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder ?? "Vincular a un producto del catálogo (para que entre al inventario)"}
          className="field text-xs pl-7"
        />
      </div>
      {open && results.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full max-h-48 overflow-auto rounded-lg border border-edge bg-surface shadow-lg text-xs">
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="w-full text-left px-3 py-2 hover:bg-edge-subtle"
                onClick={() => {
                  setSelectedLabel(`${p.code} — ${p.name}`)
                  setQ(''); setResults([]); setOpen(false)
                  onSelect(p)
                }}
              >
                <span className="font-mono text-ink-tertiary mr-2">{p.code}</span>{p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 flex items-start gap-1 text-[10px] text-ink-tertiary">
        <Info className="w-3 h-3 mt-px shrink-0" />
        {hint ?? 'Si no vinculas un producto, esta línea se contabiliza como gasto y NO suma al inventario ni al costo promedio.'}
      </p>
    </div>
  )
}
