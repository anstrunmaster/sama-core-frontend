import { redirect } from 'next/navigation'

// Ruta antigua: ahora vive dentro de /personas (se mantiene para enlaces y favoritos).
export default function ProveedoresRedirect() {
  redirect('/personas?tab=proveedores')
}
