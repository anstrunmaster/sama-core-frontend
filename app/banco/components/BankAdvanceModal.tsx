'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Wallet, Loader2, Download, FileText, CheckCircle2, Mail, Link2 } from 'lucide-react'
import { bankApi } from '../api'
import { type BankAccount } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  accounts: BankAccount[]
  onSaved: () => void
}

interface Party { id: string; name: string; identification: string }
interface Candidate {
  id: string
  movement_date: string
  amount: string | number
  description: string
  reference: string | null
  beneficiary: string | null
  bank_account_id: string
  bank_account?: { name: string; bank_name: string } | null
}
interface QuotationOpt { id: string; number: string; total: number; customer_id: string | null; status: string }

const LBL = 'text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold mb-1.5 block'

const METHODS = [
  { value: 'TRANSFER', label: 'Transferencia' },
  { value: 'CASH',     label: 'Efectivo' },
  { value: 'CHECK',    label: 'Cheque' },
  { value: 'CARD',     label: 'Tarjeta' },
  { value: 'DEPOSIT',  label: 'Depósito bancario' },
  { value: 'OTHER',    label: 'Otro' },
]

const money = (n: number) => `$${(Number.isFinite(n) ? n : 0).toFixed(2)}`
const asList = (r: any): any[] => (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : [])

export function BankAdvanceModal({ open, onClose, accounts, onSaved }: Props) {
  const today = () => new Date().toISOString().slice(0, 10)
  const [type, setType]                   = useState<'CUSTOMER' | 'SUPPLIER'>('CUSTOMER')
  const [bankAccountId, setBankAccountId] = useState('')
  const [amount, setAmount]               = useState('')
  const [movementDate, setMovementDate]   = useState(today())
  const [method, setMethod]               = useState('TRANSFER')
  const [reference, setReference]         = useState('')
  const [concept, setConcept]             = useState('')
  const [agreedTotal, setAgreedTotal]     = useState('')
  const [quotationId, setQuotationId]     = useState('')
  const [party, setParty]                 = useState<Party | null>(null)
  const [partyQuery, setPartyQuery]       = useState('')
  const [partyOpen, setPartyOpen]         = useState(false)
  const [customers, setCustomers]         = useState<Party[]>([])
  const [suppliers, setSuppliers]         = useState<Party[]>([])
  const [quotations, setQuotations]       = useState<QuotationOpt[]>([])
  const [nextNumber, setNextNumber]       = useState('')
  const [saving, setSaving]               = useState(false)
  const [error, setError]                 = useState('')
  const [saved, setSaved]                 = useState<{ id: string; number: string } | null>(null)
  const [pdfBusy, setPdfBusy]             = useState<'view' | 'download' | null>(null)
  const [emailBusy, setEmailBusy]         = useState(false)
  const [emailMsg, setEmailMsg]           = useState('')
  // Movimiento ya registrado (p. ej. importado del extracto) que se convierte en anticipo
  const [useExisting, setUseExisting]     = useState(false)
  const [candidates, setCandidates]       = useState<Candidate[]>([])
  const [candLoading, setCandLoading]     = useState(false)
  const [candQuery, setCandQuery]         = useState('')
  const [movement, setMovement]           = useState<Candidate | null>(null)
  const [autoParty, setAutoParty]         = useState(false) // cliente/proveedor sugerido desde el movimiento
  const partyRef = useRef<HTMLDivElement>(null)

  // Cerrar la lista de clientes/proveedores al hacer clic fuera o con Escape
  useEffect(() => {
    if (!partyOpen) return
    const onDown = (e: MouseEvent) => {
      if (partyRef.current && !partyRef.current.contains(e.target as Node)) setPartyOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPartyOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [partyOpen])

  // Cargar catálogos y el próximo número al abrir
  useEffect(() => {
    if (!open) return
    bankApi.nextAdvanceNumber().then(r => setNextNumber(r?.number ?? '')).catch(() => setNextNumber(''))
    bankApi.listCustomersForAdvance()
      .then(r => setCustomers(asList(r).map((c: any) => ({ id: c.id, name: c.name, identification: c.identification }))))
      .catch(() => setCustomers([]))
    bankApi.listSuppliersForAdvance()
      .then(r => setSuppliers(asList(r).map((s: any) => ({ id: s.id, name: s.legal_name, identification: s.identification }))))
      .catch(() => setSuppliers([]))
    bankApi.listQuotationsForAdvance()
      .then(r => setQuotations(asList(r).map((q: any) => ({
        id: q.id, number: q.number, total: Number(q.total), customer_id: q.customer_id ?? q.customer?.id ?? null, status: q.status,
      }))))
      .catch(() => setQuotations([]))
  }, [open])

  // Cargar los movimientos candidatos al elegir "usar uno ya registrado" (y al cambiar tipo / búsqueda)
  useEffect(() => {
    if (!open || !useExisting) return
    setCandLoading(true)
    const t = setTimeout(() => {
      bankApi.listAdvanceCandidates(type, candQuery)
        .then(r => setCandidates(asList(r)))
        .catch(() => setCandidates([]))
        .finally(() => setCandLoading(false))
    }, 250)
    return () => clearTimeout(t)
  }, [open, useExisting, type, candQuery])

  const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

  // Sugiere la contraparte a partir del movimiento: por el beneficiario/pagador o,
  // si no hay, por un único nombre del catálogo que aparezca en la descripción.
  const suggestParty = (m: Candidate, list: Party[]): Party | null => {
    const ben = m.beneficiary ? norm(m.beneficiary) : ''
    if (ben) {
      const exact = list.filter(p => norm(p.name) === ben)
      if (exact.length === 1) return exact[0]
    }
    const desc = norm(m.description || '')
    const inDesc = list.filter(p => norm(p.name).length >= 5 && desc.includes(norm(p.name)))
    return inDesc.length === 1 ? inDesc[0] : null
  }

  const pickMovement = (m: Candidate | null) => {
    setMovement(m)
    setAutoParty(false)
    if (m) {
      setAmount(Number(m.amount).toFixed(2))
      setMovementDate(String(m.movement_date).slice(0, 10))
      setBankAccountId(m.bank_account_id)
      setReference(m.reference ?? '')
      // Datos del movimiento: el concepto y la persona ya vienen de ahí; el usuario solo los confirma
      setConcept(m.description?.slice(0, 300) ?? '')
      const guess = suggestParty(m, isCustomer ? customers : suppliers)
      if (guess) { setParty(guess); setPartyQuery(''); setAutoParty(true); setQuotationId('') }
    } else {
      setAmount(''); setMovementDate(today()); setBankAccountId(''); setReference(''); setConcept('')
    }
  }

  const reset = () => {
    setUseExisting(false); setCandidates([]); setCandQuery(''); setMovement(null); setEmailBusy(false); setEmailMsg('')
    setType('CUSTOMER'); setBankAccountId(''); setAmount(''); setMovementDate(today())
    setMethod('TRANSFER'); setReference(''); setConcept(''); setAgreedTotal(''); setQuotationId('')
    setParty(null); setPartyQuery(''); setPartyOpen(false); setError(''); setSaved(null); setPdfBusy(null)
  }
  const handleClose = () => { reset(); onClose() }

  const isCustomer = type === 'CUSTOMER'
  const isCash = method === 'CASH'

  const matches = useMemo(() => {
    const q = partyQuery.trim().toLowerCase()
    const list = isCustomer ? customers : suppliers
    return (q ? list.filter(p => p.name.toLowerCase().includes(q) || p.identification.includes(q)) : list).slice(0, 8)
  }, [partyQuery, isCustomer, customers, suppliers])

  const openQuotations = useMemo(
    () => quotations.filter(q => q.customer_id === party?.id && !['INVOICED', 'REJECTED', 'EXPIRED'].includes(q.status)),
    [quotations, party],
  )

  const amt = parseFloat(amount) || 0
  const agreed = parseFloat(agreedTotal) || 0
  const pending = agreed > 0 ? Math.max(0, agreed - amt) : null

  const pickQuotation = (id: string) => {
    setQuotationId(id)
    const q = quotations.find(x => x.id === id)
    if (q) setAgreedTotal(q.total.toFixed(2))
  }

  const changeType = (t: 'CUSTOMER' | 'SUPPLIER') => {
    setType(t); setParty(null); setPartyQuery(''); setQuotationId('')
    pickMovement(null) // un movimiento elegido solo sirve para el tipo con que se buscó
  }

  const handleSave = async () => {
    setError('')
    if (!party)               { setError(isCustomer ? 'Selecciona el cliente de la lista' : 'Selecciona el proveedor de la lista'); return }
    if (useExisting && !movement) { setError('Selecciona el movimiento que quieres convertir en anticipo'); return }
    if (!bankAccountId)       { setError('Selecciona una cuenta bancaria'); return }
    if (!amt || amt <= 0)     { setError('El monto debe ser mayor a 0'); return }
    if (!movementDate)        { setError('Selecciona una fecha'); return }
    if (!isCash && !reference.trim()) { setError('Ingresa el N.º de referencia (transferencia, cheque o lote)'); return }
    if (agreed > 0 && amt > agreed)   { setError('El anticipo no puede superar el total pactado'); return }

    setSaving(true)
    try {
      const r = await bankApi.createAdvance({
        type,
        bank_account_id: bankAccountId,
        amount:          amt,
        movement_date:   movementDate,
        counterpart_name: party.name,
        ...(isCustomer ? { customer_id: party.id } : { supplier_id: party.id }),
        payment_method:  method,
        bank_movement_id: useExisting && movement ? movement.id : undefined,
        reference:       isCash ? undefined : reference.trim() || undefined,
        concept:         concept.trim() || undefined,
        quotation_id:    isCustomer && quotationId ? quotationId : undefined,
        agreed_total:    agreed > 0 ? agreed : undefined,
      })
      const adv = r?.advance ?? r?.data?.advance
      setSaved({ id: adv?.id, number: adv?.number ?? '' })
      onSaved()
    } catch (e: any) {
      setError(e.message || 'Error al registrar el anticipo')
    } finally {
      setSaving(false)
    }
  }

  const receipt = async (mode: 'view' | 'download') => {
    if (!saved?.id) return
    setPdfBusy(mode)
    try {
      const blob = await bankApi.advanceReceiptPdf(saved.id)
      const url = URL.createObjectURL(blob)
      if (mode === 'view') {
        window.open(url, '_blank')
      } else {
        const a = document.createElement('a')
        a.href = url; a.download = `recibo-anticipo-${saved.number || 'ANT'}.pdf`; a.click()
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e: any) {
      setError(e.message || 'No se pudo generar el recibo')
    } finally {
      setPdfBusy(null)
    }
  }

  const sendEmail = async () => {
    if (!saved?.id) return
    setEmailBusy(true); setError(''); setEmailMsg('')
    try {
      const r = await bankApi.sendAdvanceReceiptEmail(saved.id)
      setEmailMsg(`Recibo enviado a ${r.email}`)
    } catch (e: any) {
      setError(e.message || 'No se pudo enviar el correo')
    } finally {
      setEmailBusy(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto py-6">
      <div className="card-raised w-full max-w-lg mx-4 p-6 shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-amber-500" />
            <h3 className="text-base font-bold text-ink-primary">Registrar anticipo</h3>
          </div>
          <button onClick={handleClose} className="text-ink-tertiary hover:text-ink-primary transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {saved ? (
          /* ── Anticipo registrado ───────────────────────────────────── */
          <div className="space-y-4">
            <div className="flex flex-col items-center text-center py-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mb-2" />
              <p className="text-sm font-semibold text-ink-primary">Anticipo registrado</p>
              <p className="font-mono text-lg font-bold text-amber-600 dark:text-amber-400 mt-1">{saved.number}</p>
              <p className="text-xs text-ink-tertiary mt-1">Ya puedes entregar el recibo a {isCustomer ? 'tu cliente' : 'tu proveedor'}.</p>
            </div>
            {error && <p className="text-xs text-red-600 dark:text-red-400 text-center">{error}</p>}
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => receipt('view')} disabled={!!pdfBusy}
                className="py-2.5 rounded-lg border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                {pdfBusy === 'view' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                Ver recibo
              </button>
              <button onClick={() => receipt('download')} disabled={!!pdfBusy}
                className="py-2.5 rounded-lg bg-amber-500 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                {pdfBusy === 'download' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Descargar PDF
              </button>
            </div>
            {isCustomer && (
              <button onClick={sendEmail} disabled={emailBusy || !!emailMsg}
                className="w-full py-2.5 rounded-lg border border-blue-500/30 bg-blue-500/10 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 disabled:opacity-60 transition-all flex items-center justify-center gap-2">
                {emailBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : emailMsg ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5" />}
                {emailMsg || 'Enviar recibo por email al cliente'}
              </button>
            )}
            <button onClick={handleClose}
              className="w-full py-2.5 rounded-lg border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong transition-all">
              Cerrar
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* N.º de anticipo */}
            <div className="flex items-center justify-between rounded-lg bg-edge-subtle border border-edge px-3 py-2">
              <span className="text-[10px] uppercase tracking-widest text-ink-tertiary font-semibold">N.º de anticipo</span>
              <span className="font-mono text-sm font-semibold text-ink-primary">{nextNumber || 'Automático'}</span>
            </div>

            {/* Tipo */}
            <div>
              <label className={LBL}>Tipo de anticipo</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'CUSTOMER', label: '📥 De cliente', sub: 'Entra dinero' },
                  { value: 'SUPPLIER', label: '📤 A proveedor', sub: 'Sale dinero' },
                ].map(o => (
                  <button key={o.value} onClick={() => changeType(o.value as any)}
                    className={`py-3 px-3 rounded-xl text-left transition-all border ${
                      type === o.value
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                        : 'bg-edge-subtle border-edge text-ink-tertiary hover:text-ink-primary'
                    }`}>
                    <p className="text-xs font-semibold">{o.label}</p>
                    <p className="text-[10px] opacity-70 mt-0.5">{o.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Origen del movimiento: nuevo o uno ya registrado */}
            <div>
              <label className={LBL}>Movimiento bancario</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { v: false, label: 'Registrar uno nuevo', sub: 'Aún no está en el banco del sistema' },
                  { v: true,  label: 'Usar uno ya registrado', sub: 'Ya lo importé o lo registré' },
                ].map(o => (
                  <button key={String(o.v)} onClick={() => { setUseExisting(o.v); if (!o.v) pickMovement(null) }}
                    className={`py-2.5 px-3 rounded-xl text-left transition-all border ${
                      useExisting === o.v
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                        : 'bg-edge-subtle border-edge text-ink-tertiary hover:text-ink-primary'
                    }`}>
                    <p className="text-xs font-semibold">{o.label}</p>
                    <p className="text-[10px] opacity-70 mt-0.5">{o.sub}</p>
                  </button>
                ))}
              </div>

              {useExisting && (
                <div className="mt-3 space-y-2">
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 flex gap-2">
                    <Link2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      Elige el {isCustomer ? 'depósito o transferencia recibida' : 'pago o transferencia enviada'} que ya está en el sistema.
                      <strong> No se crea otro movimiento ni cambia el saldo del banco</strong>: solo se marca como anticipo.
                      Si ya fue conciliado con una factura, no aparecerá aquí.
                    </span>
                  </div>
                  <input type="text" value={candQuery} onChange={e => setCandQuery(e.target.value)}
                    placeholder="Buscar por descripción, referencia o nombre…" className="field w-full" />
                  <div className="rounded-lg border border-edge max-h-48 overflow-y-auto divide-y divide-edge-subtle">
                    {candLoading ? (
                      <p className="px-3 py-3 text-xs text-ink-tertiary flex items-center gap-2"><Loader2 className="w-3 h-3 animate-spin" /> Buscando…</p>
                    ) : candidates.length === 0 ? (
                      <p className="px-3 py-3 text-xs text-ink-tertiary">
                        No hay {isCustomer ? 'ingresos' : 'pagos'} pendientes sin conciliar. Importa el extracto primero o registra uno nuevo.
                      </p>
                    ) : candidates.map(c => (
                      <button key={c.id} onClick={() => pickMovement(movement?.id === c.id ? null : c)}
                        className={`w-full text-left px-3 py-2 transition-colors ${movement?.id === c.id ? 'bg-amber-500/10' : 'hover:bg-edge-subtle'}`}>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-medium text-ink-primary truncate">{c.description}</span>
                          <span className="text-xs font-mono font-semibold text-ink-primary shrink-0">{money(Number(c.amount))}</span>
                        </div>
                        <div className="text-[10px] text-ink-tertiary mt-0.5 flex gap-2 flex-wrap">
                          <span>{String(c.movement_date).slice(0, 10)}</span>
                          {c.reference && <span>Ref. {c.reference}</span>}
                          {c.bank_account && <span>{c.bank_account.name}</span>}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Cliente / Proveedor (del sistema) */}
            <div className="relative" ref={partyRef}>
              <label className={LBL}>{isCustomer ? 'Cliente *' : 'Proveedor *'}</label>
              {party ? (
                <div className="field w-full flex items-center justify-between">
                  <span className="text-sm truncate">{party.name} <span className="text-ink-tertiary">· {party.identification}</span></span>
                  <button onClick={() => { setParty(null); setPartyQuery(''); setQuotationId(''); setAutoParty(false) }} className="text-ink-tertiary hover:text-ink-primary ml-2">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={partyQuery}
                    onChange={e => { setPartyQuery(e.target.value); setPartyOpen(true) }}
                    onFocus={() => setPartyOpen(true)}
                    placeholder={isCustomer ? 'Buscar por nombre o RUC/cédula…' : 'Buscar proveedor por razón social o RUC…'}
                    className="field w-full"
                  />
                  {partyOpen && (
                    <div className="absolute z-10 left-0 right-0 mt-1 rounded-lg border border-edge bg-surface shadow-xl max-h-52 overflow-y-auto">
                      {matches.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-ink-tertiary">
                          Sin resultados. Crea {isCustomer ? 'el cliente' : 'el proveedor'} en Personas.
                        </p>
                      ) : matches.map(p => (
                        <button key={p.id} onClick={() => { setParty(p); setPartyOpen(false) }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-edge-subtle transition-colors">
                          {p.name} <span className="text-ink-tertiary text-xs">· {p.identification}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              {movement && (
                <p className={`mt-1 text-[11px] ${autoParty ? 'text-emerald-600 dark:text-emerald-400' : party ? 'text-ink-tertiary' : 'text-amber-700 dark:text-amber-300'}`}>
                  {autoParty
                    ? `Sugerido a partir del movimiento (${movement.beneficiary || 'descripción'}). Verifica que sea ${isCustomer ? 'el cliente' : 'el proveedor'} correcto.`
                    : party
                      ? ''
                      : `No pudimos identificar ${isCustomer ? 'al cliente' : 'al proveedor'} en este movimiento: selecciónalo de la lista.`}
                </p>
              )}
            </div>

            {/* Cotización (opcional, solo cliente) */}
            {isCustomer && party && openQuotations.length > 0 && (
              <div>
                <label className={LBL}>Cotización (opcional)</label>
                <select value={quotationId} onChange={e => pickQuotation(e.target.value)} className="field w-full">
                  <option value="">Sin cotización</option>
                  {openQuotations.map(q => (
                    <option key={q.id} value={q.id}>{q.number} — {money(q.total)}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Concepto */}
            <div>
              <label className={LBL}>Concepto (se imprime en el recibo)</label>
              <input type="text" maxLength={300} value={concept} onChange={e => setConcept(e.target.value)}
                placeholder="Anticipo por Desarrollo Web…" className="field w-full" />
              {movement && (
                <p className="mt-1 text-[11px] text-ink-tertiary">
                  Tomado de la descripción del movimiento. Edítalo si quieres que el recibo diga otra cosa.
                </p>
              )}
            </div>

            {/* Monto, total pactado, fecha */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={LBL}>Monto *</label>
                <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}
                  disabled={!!movement} placeholder="0.00" className="field w-full text-right disabled:opacity-60" />
              </div>
              <div>
                <label className={LBL}>Total pactado</label>
                <input type="number" min="0.01" step="0.01" value={agreedTotal} onChange={e => setAgreedTotal(e.target.value)}
                  placeholder="Opcional" className="field w-full text-right" />
              </div>
              <div>
                <label className={LBL}>Fecha *</label>
                <input type="date" value={movementDate} onChange={e => setMovementDate(e.target.value)} disabled={!!movement} className="field w-full disabled:opacity-60" />
              </div>
            </div>
            {pending !== null && (
              <p className="text-xs text-ink-tertiary -mt-2">
                Saldo pendiente tras este anticipo: <span className="font-semibold text-ink-secondary">{money(pending)}</span>
              </p>
            )}

            {/* Aviso tributario (IVA) — solo anticipos de clientes */}
            {isCustomer && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 space-y-1">
                <p className="font-semibold">¿Cuándo debo facturar este anticipo?</p>
                <p>
                  <span className="font-semibold">Servicios:</span> puedes facturar al terminar de liquidar el servicio
                  (el contribuyente elige entre la prestación o el cobro, total o parcial). Este recibo es un documento
                  interno y no reemplaza a la factura.
                </p>
                <p>
                  <span className="font-semibold">Bienes (productos):</span> el IVA se genera con la entrega o con el
                  primer pago, total o parcial, lo que ocurra antes. Si este anticipo es por bienes, debes emitir la
                  factura por lo cobrado.
                </p>
                <p className="text-amber-800">Ante la duda, consulta con tu contador.</p>
              </div>
            )}

            {/* Forma de pago y referencia */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LBL}>Forma de pago *</label>
                <select value={method} onChange={e => setMethod(e.target.value)} className="field w-full">
                  {METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>N.º de referencia {isCash ? '' : '*'}</label>
                <input type="text" maxLength={100} value={isCash ? '' : reference} disabled={isCash || !!movement?.reference}
                  onChange={e => setReference(e.target.value)}
                  placeholder={isCash ? 'No aplica' : 'N.º de transferencia / cheque / lote'}
                  className="field w-full disabled:opacity-50" />
              </div>
            </div>

            {/* Cuenta bancaria */}
            <div>
              <label className={LBL}>{isCash ? 'Caja / cuenta *' : 'Cuenta bancaria *'}</label>
              <select value={bankAccountId} onChange={e => setBankAccountId(e.target.value)} disabled={!!movement} className="field w-full disabled:opacity-60">
                <option value="">Seleccionar cuenta...</option>
                {accounts.map(a => (
                  <option key={a.id} value={a.id}>{a.name} — {a.bank_name}</option>
                ))}
              </select>
            </div>

            {/* Info contable */}
            <div className="rounded-lg bg-edge-subtle border border-edge px-3 py-2.5 text-[11px] text-ink-tertiary">
              {isCustomer
                ? '📒 Asiento: Débito Banco · Crédito Anticipos de clientes. El recibo no es un comprobante de venta.'
                : '📒 Asiento: Débito Anticipos a proveedores · Crédito Banco'}
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <div className="flex gap-3 pt-1">
              <button onClick={handleClose}
                className="flex-1 py-2.5 rounded-lg border border-edge text-sm text-ink-secondary hover:text-ink-primary hover:border-edge-strong transition-all">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving}
                className="flex-1 py-2.5 rounded-lg bg-amber-500 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wallet className="w-3.5 h-3.5" />}
                Registrar anticipo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
