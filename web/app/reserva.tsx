'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, Check, CheckCircle2, Clock3, Wrench } from 'lucide-react'
import { duration, formatted, isWeekday, message, request, RequestError, time, titleCase, type Availability, type Detail, type Info } from './model'
import { ErrorBox, ServiceIcon } from './ui'

type Props = { info: Info; initialDay: string; current?: Detail; onSaved: (booking:Detail)=>void; onCancel?:()=>void }
export default function ReservationForm({info, initialDay, current, onSaved, onCancel}:Props) {
  const [service, setService] = useState(current?.service ?? info.services[0].id)
  const [day, setDay] = useState(current?.day ?? initialDay)
  const [mechanic, setMechanic] = useState(current?.mechanic ?? 0)
  const [minute, setMinute] = useState<number|null>(current?.minute ?? null)
  const [customer, setCustomer] = useState(current?.customer ?? '')
  const [vehicle, setVehicle] = useState(current?.vehicle ?? '')
  const [loaded, setLoaded] = useState<{key:string; value:Availability}|null>(null)
  const [slotError, setSlotError] = useState('')
  const [error, setError] = useState('')
  const [refresh,setRefresh] = useState(0)
  const [saving, setSaving] = useState(false)
  const inFlight = useRef(false)
  const retryKey = useRef({data:'', key:''})
  const selected = info.services.find(item=>item.id===service)!
  const members = info.mechanics.filter(member=>member.services.includes(service))
  const validDay = Boolean(day && day >= info.today && day <= info.limit && isWeekday(day))
  const availabilityPath = ['horarios',day,service,mechanic,current?.id ?? 0].join('/')
  const queryKey = availabilityPath + '#' + refresh
  const schedule = loaded?.key === queryKey ? loaded.value : null

  useEffect(() => {
    setSlotError('')
    if (!validDay) return
    const controller = new AbortController()
    request<Availability>(availabilityPath, { signal: controller.signal }).then(value=>{
      if (!controller.signal.aborted) {
        setLoaded({key:queryKey,value})
        setMinute(previous=>value.times.some(s=>s.minute===previous && s.mechanics.length) ? previous : null)
      }
    }).catch(err=>{if(!controller.signal.aborted)setSlotError(message(err))})
    return ()=>controller.abort()
  },[availabilityPath,queryKey,validDay])

  function changeService(id:string) { setService(id); setMechanic(0); setMinute(null); setError('') }
  function resetDate(value:string) { setDay(value); setMinute(null); setError('') }
  function changeMechanic(value:number) { setMechanic(value); setError('') }
  const chosen = schedule?.times.find(slot=>slot.minute===minute && slot.mechanics.length)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!chosen || minute===null || inFlight.current) return
    const body = current
      ? {day, minute, mechanic, version:current.version}
      : {day, minute, mechanic, service, vehicle:vehicle.trim(), customer:customer.trim()}
    const signature=JSON.stringify(body)
    if (retryKey.current.data!==signature) retryKey.current={data:signature,key:crypto.randomUUID()}
    inFlight.current=true; setSaving(true); setError('')
    try {
      const result=await request<Detail>(current?'turnos/'+current.id:'turnos',{body,key:retryKey.current.key})
      onSaved(result)
    } catch (err) {
      setError(message(err))
      if (err instanceof RequestError && err.status===409) setRefresh(n=>n+1)
    } finally { inFlight.current=false; setSaving(false) }
  }

  return <form onSubmit={submit} className={current?'booking-form editing':'booking-form'}>
    {!current && <fieldset><legend>Servicio</legend><div className="services">
      {info.services.map(s=><button type="button" className={'service-choice '+(s.id===service?'selected':'')} key={s.id} aria-pressed={s.id===service} onClick={()=>changeService(s.id)}>
        <span className={'service-icon '+s.id}><ServiceIcon service={s.id}/></span><span><b>{s.name}</b><small>{duration(s.duration)}</small></span>{s.id===service&&<Check size={17}/>}
      </button>)}
    </div></fieldset>}
    <fieldset><legend>{current?'Asignación del turno':'Día y horario'}</legend>
      <div className="form-pair"><label>Día del turno<input type="date" min={info.today} max={info.limit} value={day} required onChange={event=>resetDate(event.target.value)}/></label>
      <label>Mecánico<select aria-label="Mecánico" value={mechanic} onChange={e=>changeMechanic(Number(e.target.value))}>{!current&&<option value="0">Sin preferencia</option>}{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label></div>
      <p className="field-note"><Clock3 size={15}/>Comienzos cada 30 minutos, en horario de Buenos Aires.</p>
      {!validDay ? <p className="hint" role="status">Elegí un día de lunes a viernes dentro de los próximos 45 días.</p> : slotError ? <ErrorBox retry={()=>setRefresh(n=>n+1)}>{slotError}</ErrorBox> : !schedule ? <p className="hint" role="status">Consultando horarios…</p> : <>
        <div className="times" aria-label="Horarios de inicio">{schedule.times.map(slot=><button type="button" key={slot.minute} disabled={!slot.mechanics.length} aria-pressed={minute===slot.minute} className={minute===slot.minute?'chosen':''} onClick={()=>{setMinute(slot.minute);setError('')}}>{time(slot.minute)}</button>)}</div>
        {!schedule.times.some(slot=>slot.mechanics.length>0)&&<p className="hint" role="status">Este día está completo para la selección. Probá con otra fecha o mecánico.</p>}
      </>}
    </fieldset>
    {!current&&<fieldset><legend>Datos del turno</legend><div className="form-pair"><label>Nombre del cliente<input placeholder="Ej. Ana Pérez" autoComplete="off" value={customer} minLength={2} maxLength={80} required onChange={e=>setCustomer(e.target.value)}/></label><label>Vehículo<input placeholder="Ej. Fiat Cronos" autoComplete="off" value={vehicle} minLength={2} maxLength={80} required onChange={e=>setVehicle(e.target.value)}/></label></div><p className="field-note">Es una demostración. Podés usar un nombre y un vehículo ficticios.</p></fieldset>}
    {error&&<ErrorBox>{error}</ErrorBox>}
    <div className="submitbar"><span>{chosen&&minute!==null ? time(minute)+'–'+time(minute+selected.duration)+' · '+duration(selected.duration) : 'Seleccioná un horario disponible'}</span>
      <div>{onCancel&&<button type="button" className="secondary" onClick={onCancel}>Volver</button>}<button className="primary" type="submit" disabled={!chosen||saving||(!current&&(!customer.trim()||!vehicle.trim()))||Boolean(current?.assigned && day===current.day && minute===current.minute && mechanic===current.mechanic)}>{saving?'Guardando…':current?(current.assigned?'Guardar cambios':'Confirmar asignación'):'Confirmar reserva'}</button></div></div>
  </form>
}

export function Confirmation({detail,info,another}:{detail:Detail;info:Info;another:()=>void}) {
  const service=info.services.find(s=>s.id===detail.service)!
  return <section className="card confirmation" role="status"><span className="success-icon"><CheckCircle2 size={31}/></span><h2>Reserva confirmada</h2>
    <p>{detail.customer}, tu turno para <strong>{detail.vehicle}</strong> quedó registrado con el código <strong>{detail.code}</strong>.</p>
    <div className="receipt"><div><CalendarDays/><span>{titleCase(formatted(detail.day))}</span></div><div><Clock3/><span>{time(detail.minute)}–{time(detail.minute+detail.duration)}</span></div><div><ServiceIcon service={detail.service}/><span>{service.name}</span></div><div><Wrench/><span>{detail.assigned?info.mechanics.find(m=>m.id===detail.mechanic)?.name:'El taller va a asignar el mecánico'}</span></div></div>
    <div className="actions"><a className="primary" href={'/?dia='+detail.day+'&turno='+detail.id}>Ver en la agenda</a><button className="secondary" onClick={another}>Reservar otro turno</button></div>
  </section>
}
