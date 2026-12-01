'use client'
import { useEffect, useRef } from 'react'
import { Activity, CalendarDays, CarFront, CircleDot, Droplet, ScanLine, X } from 'lucide-react'
import type { Info } from './model'

export function ServiceIcon({ service, size = 20 }: { service: string; size?: number }) {
  const Icon = { aceite: Droplet, frenos: CircleDot, diagnostico: Activity, alineacion: ScanLine }[service] ?? CarFront
  return <Icon size={size} aria-hidden="true" strokeWidth={1.8}/>
}
export function Avatar({ id, info }: { id: number; info: Info }) {
  const mechanic = info.mechanics.find(m => m.id === id)
  return <span aria-hidden="true" className={'avatar tone-' + id}>{mechanic?.initials ?? '–'}</span>
}
export function SiteHeader({ booking }: { booking: boolean }) {
  return <header className="topbar"><div className="topinner">
    <a className="wordmark" href="/" aria-label="Biela, agenda del taller"><img alt="" width="38" height="38" src="/biela-icon.svg"/><strong>Biela</strong></a>
    <div className="brand-sub">Turnos de taller</div>
    <nav aria-label="Navegación principal"><a aria-current={!booking ? 'page' : undefined} href="/"><CalendarDays size={16}/>Agenda</a><a aria-current={booking ? 'page' : undefined} href="/reservar/"><CarFront size={17}/>Reservar</a></nav>
    <div className="workspace-tag"><span className="live-dot"/>Taller de demostración</div>
  </div></header>
}
export function ErrorBox({ children, retry }: { children: React.ReactNode; retry?: () => void }) {
  return <div className="error" role="alert">{children}{retry && <button type="button" onClick={retry}>Reintentar</button>}</div>
}
export function Modal({ title, children, close }: {title:string; children:React.ReactNode; close:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current
    node?.showModal()
    return () => node?.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="modal-content"><div className="modal-top"><h2>{title}</h2><button type="button" aria-label="Cerrar" className="icon-button" onClick={close}><X size={21}/></button></div>{children}</div>
  </dialog>
}
