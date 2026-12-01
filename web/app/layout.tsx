import type { Metadata } from 'next'
import '@fontsource-variable/dm-sans/latin.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './styles.css'

export const metadata: Metadata = {
  title: 'Biela · Turnos de taller',
  description: 'Reservas de servicios y agenda del equipo de un taller mecánico.',
  icons: { icon: '/biela-icon.svg' },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es-AR"><body>{children}</body></html>
}
