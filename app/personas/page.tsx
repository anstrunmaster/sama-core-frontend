'use client'
import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Users, Building2 } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { usePermissions, canView } from '@/hooks/usePermissions'
import { ClientesTab } from './components/ClientesTab'
import { ProveedoresTab } from './components/ProveedoresTab'

type TabKey = 'clientes' | 'proveedores'

/**
 * Cada pestaña conserva el permiso de módulo que ya tenía como pantalla
 * independiente (comercial.clientes / comercial.proveedores).
 */
const TABS: { key: TabKey; label: string; icon: React.ElementType; module: string }[] = [
  { key: 'clientes',    label: 'Clientes',    icon: Users,     module: 'comercial.clientes' },
  { key: 'proveedores', label: 'Proveedores', icon: Building2, module: 'comercial.proveedores' },
]

function PersonasContent() {
  const router = useRouter()
  const params = useSearchParams()
  const { data: permissions } = usePermissions()

  const tabs = TABS.filter(t => canView(permissions, t.module))
  const requested = params.get('tab')
  const active: TabKey | undefined = tabs.find(t => t.key === requested)?.key ?? tabs[0]?.key

  function selectTab(key: TabKey) {
    router.replace(`/personas?tab=${key}`, { scroll: false })
  }

  return (
    <DashboardLayout>
      <div className="px-6 pt-6">
        <h1 className="text-xl font-bold text-ink-primary tracking-tight">Personas</h1>
        <p className="text-sm text-ink-tertiary mt-0.5">Tus clientes y proveedores en un solo lugar</p>

        {tabs.length > 0 && (
          <div role="tablist" className="mt-4 flex gap-1 border-b border-edge">
            {tabs.map(t => {
              const Icon = t.icon
              const isActive = t.key === active
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectTab(t.key)}
                  className={
                    'flex items-center gap-2 px-4 py-2.5 text-sm -mb-px border-b-2 transition-all ' +
                    (isActive
                      ? 'border-blue text-blue font-semibold'
                      : 'border-transparent text-ink-secondary hover:text-ink-primary hover:border-edge-strong')
                  }
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {tabs.length === 0 && (
        <p className="p-6 text-sm text-ink-tertiary">No tienes acceso a clientes ni proveedores.</p>
      )}
      {active === 'clientes'    && <ClientesTab />}
      {active === 'proveedores' && <ProveedoresTab />}
    </DashboardLayout>
  )
}

export default function PersonasPage() {
  return (
    <Suspense fallback={null}>
      <PersonasContent />
    </Suspense>
  )
}
