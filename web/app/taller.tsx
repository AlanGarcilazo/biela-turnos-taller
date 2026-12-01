'use client'
import { useEffect, useState } from 'react'
import { CalendarDays, CalendarPlus, CarFront, ChevronLeft, ChevronRight, Clock3, Code2, MapPin, SlidersHorizontal, UsersRound, Wrench } from 'lucide-react'
import { addDays, duration, formatted, isWeekday, message, request, time, titleCase, weekOf, type Booking, type Board, type Detail, type Info } from './model'
import { Avatar, ErrorBox, Modal, ServiceIcon, SiteHeader } from './ui'
import ReservationForm, { Confirmation } from './reserva'

function WorkshopInfo() {
  return <section className="card workshop-info"><h2>El taller</h2><p><Clock3 size={17}/><span>Lunes a viernes<strong>09:00–17:00</strong></span></p><p><MapPin size={17}/><span>Horario local<strong>Buenos Aires, Argentina</strong></span></p></section>
}
function Hero({booking,day}:{booking:boolean;day:string}) {
  return <section className="hero"><div className="hero-photo" aria-hidden="true"/><div className="hero-inner">
    <div className="hero-tag"><span className="light-dot"/>{booking?'Atención al cliente':'Panel de operaciones'}</div>
    <h1>{booking?'Reservá tu turno':'Agenda del taller'}</h1>
    <p>{booking?'Elegí el servicio, el mecánico y un horario disponible.':'Reservas y asignaciones del equipo de mecánica.'}</p>
    {!booking&&<a className="hero-button" href={'/reservar/'+(day?'?dia='+day:'')}><CalendarPlus size={18}/>Nuevo turno</a>}
  </div></section>
}

function AgendaDay({info,day,board,choose,open,retry,loadError}:{info:Info;day:string;board:Board|null;choose:(d:string)=>void;open:(id:number)=>void;retry:()=>void;loadError:string}) {
  const [mechanic,setMechanic]=useState(0)
  const weekdays=weekOf(day)
  const rows=board?.day===day ? board.bookings : null
  const visible=rows?.filter(item=>mechanic===-1?!item.assigned:!mechanic||(item.assigned&&item.mechanic===mechanic))??[]
  const pending=rows?.filter(item=>!item.assigned).length ?? 0
  const total=(rows??[]).reduce((sum,item)=>sum+item.duration,0)
  const updateDay=(d:string)=>choose(d)
  return <>
    <section className="metrics" aria-label="Resumen del día">
      <div><span className="metric-icon mint"><CalendarDays/></span><span><small>Turnos del día</small><strong>{rows?rows.length:'—'}</strong></span></div>
      <div><span className="metric-icon apricot"><Clock3/></span><span><small>Horas reservadas</small><strong>{rows?duration(total):'—'}</strong></span></div>
      <div><span className="metric-icon blue"><UsersRound/></span><span><small>Por asignar</small><strong>{rows?pending:'—'}</strong></span></div>
    </section>
    <div className="dashboard-grid"><section className="card schedule" aria-labelledby="agenda-title">
      <div className="section-head"><div><span className="overline">Calendario</span><h2 id="agenda-title">{titleCase(formatted(day,{month:'long',year:'numeric'}))}</h2></div>
        <div className="week-controls"><button className="icon-button" aria-label="Semana anterior" onClick={()=>updateDay(addDays(day,-7))}><ChevronLeft/></button><button className="today" onClick={()=>updateDay(isWeekday(info.today)?info.today:info.suggested)}>{isWeekday(info.today)?'Hoy':'Próximo hábil'}</button><button className="icon-button" aria-label="Semana siguiente" onClick={()=>updateDay(addDays(day,7))}><ChevronRight/></button></div>
      </div>
      <div className="day-strip" aria-label="Días de la semana">{weekdays.map(d=><button key={d} aria-label={formatted(d)} aria-pressed={d===day} onClick={()=>updateDay(d)} className={(d===day?'active ':'')+(d===info.today?'is-today':'')}><span>{formatted(d,{weekday:'short'}).replace('.','')}</span><strong>{Number(d.slice(-2))}</strong></button>)}</div>
      <div className="list-head"><h3>{titleCase(formatted(day,{weekday:'long',day:'numeric'}))}</h3><span><SlidersHorizontal size={15}/><label className="sr-only" htmlFor="team-filter">Filtrar por mecánico</label><select id="team-filter" value={mechanic} onChange={e=>setMechanic(Number(e.target.value))}><option value={0}>Todo el equipo</option><option value={-1}>Por asignar</option>{info.mechanics.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></span></div>
      {loadError?<ErrorBox retry={retry}>{loadError}</ErrorBox>:!rows?<p className="loading" role="status">Cargando turnos…</p>:visible.length?<ul className="booking-list">{visible.map(item=><BookingRow key={item.id} item={item} info={info} open={()=>open(item.id)}/>)}</ul>:<div className="empty"><CalendarDays size={28}/><h3>Agenda libre</h3><p>{mechanic===-1?'Todos los turnos del día ya tienen mecánico.':mechanic?'Este mecánico no tiene turnos para el día elegido.':'Todavía no hay reservas para este día.'}</p>{day>=info.today&&day<=info.limit&&<a href={'/reservar/?dia='+day}>Reservar un turno</a>}</div>}
    </section><aside className="aside-stack"><section className="card team"><div className="section-head"><div><span className="overline">Personal</span><h2>Equipo del taller</h2></div><UsersRound className="heading-icon" size={22}/></div>
      {info.mechanics.map(m=><button key={m.id} className={'team-row '+(mechanic===m.id?'selected':'')} aria-pressed={mechanic===m.id} aria-label={'Filtrar agenda de '+m.name} onClick={()=>setMechanic(prev=>prev===m.id?0:m.id)}><Avatar id={m.id} info={info}/><span><b>{m.name}</b><small>{m.role}</small></span><span className="team-count" title="Turnos del día">{rows?rows.filter(b=>b.assigned&&b.mechanic===m.id).length:'—'}</span></button>)}
    </section><WorkshopInfo/></aside></div>
  </>
}
function BookingRow({item,info,open}:{item:Booking;info:Info;open:()=>void}) {
  const m=info.mechanics.find(p=>p.id===item.mechanic)!
  return <li><button className="booking-row" onClick={open} aria-label={'Ver turno '+item.code+' de '+item.customer}>
    <span className="row-time"><b>{time(item.minute)}</b><small>{duration(item.duration)}</small></span><span className={'service-icon '+item.service}><ServiceIcon service={item.service}/></span>
    <span className="row-main"><b>{info.services.find(s=>s.id===item.service)?.name}</b><small>{item.vehicle}<i>·</i>{item.customer}</small></span>
    {item.assigned?<span className="row-person"><Avatar id={item.mechanic} info={info}/><span>{m.name.split(' ')[0]}</span></span>:<span className="pending-tag" title="Mecánico por asignar"><Clock3 size={15}/><span>Por asignar</span></span>}<ChevronRight className="row-arrow" size={17}/>
  </button></li>
}

function BookingDetail({data,info,edit}:{data:Detail;info:Info;edit:()=>void}) {
  return <><div className="detail-title"><span className={'service-icon '+data.service}><ServiceIcon service={data.service}/></span><div><span className="mono">{data.code}</span><h3>{info.services.find(s=>s.id===data.service)?.name}</h3></div></div>
    <dl className="detail-grid"><div><dt>Cliente</dt><dd>{data.customer}</dd></div><div><dt>Vehículo</dt><dd>{data.vehicle}</dd></div><div><dt>Día y horario</dt><dd>{formatted(data.day,{day:'numeric',month:'short'})} · {time(data.minute)}–{time(data.minute+data.duration)}</dd></div><div><dt>Mecánico</dt><dd>{data.assigned?info.mechanics.find(m=>m.id===data.mechanic)?.name:'Por asignar'}</dd></div></dl>
    <h3 className="history-title">Historial del turno</h3><ol className="history">{data.history.map((h,i)=><li key={data.history.length-i}><span className="history-dot"/><div><b>{titleCase(h.action)}</b><span>{formatted(h.day,{day:'numeric',month:'short'})} · {time(h.minute)} · {h.mechanic?info.mechanics.find(m=>m.id===h.mechanic)?.name:'Por asignar'}</span></div></li>)}</ol>
    <div className="actions"><button className="primary" onClick={edit}><Wrench size={17}/>{data.assigned?'Cambiar horario o mecánico':'Asignar mecánico'}</button></div></>
}

export default function Taller({mode}:{mode:'agenda'|'reservar'}) {
  const booking=mode==='reservar'
  const [info,setInfo]=useState<Info|null>(null),[day,setDay]=useState('')
  const [board,setBoard]=useState<Board|null>(null),[attempt,refresh]=useState(0),[boot,setBoot]=useState(0)
  const [initError,setInitError]=useState(''),[boardError,setBoardError]=useState(''),[detailError,setDetailError]=useState('')
  const [id,setId]=useState(0),[detail,setDetail]=useState<Detail|null>(null),[editing,setEditing]=useState(false)
  const [confirmation,setConfirmation]=useState<Detail|null>(null),[notice,setNotice]=useState('')
  useEffect(()=>{
    const controller=new AbortController(); setInitError('')
    request<Info>('iniciar',{body:{},signal:controller.signal}).then(result=>{
      if(controller.signal.aborted)return
      const params=new URLSearchParams(location.search), input=params.get('dia')??''
      const valid=/^\d{4}-\d{2}-\d{2}$/.test(input)&&isWeekday(input)&&(!booking||(input>=result.today&&input<=result.limit))
      setDay(valid?input:result.suggested); setInfo(result)
      const requested=Number(params.get('turno'))
      if(!booking&&Number.isSafeInteger(requested)&&requested>0)setId(requested)
    }).catch(e=>{if(!controller.signal.aborted)setInitError(message(e))})
    return ()=>controller.abort()
  },[booking,boot])
  useEffect(()=>{
    if(!info||!day||booking)return
    const controller=new AbortController();setBoardError('')
    request<Board>('agenda/'+day,{signal:controller.signal}).then(result=>{if(!controller.signal.aborted)setBoard(result)}).catch(e=>{if(!controller.signal.aborted)setBoardError(message(e))})
    return ()=>controller.abort()
  },[info,day,attempt,booking])
  useEffect(()=>{
    const reload=()=>refresh(v=>v+1)
    window.addEventListener('focus',reload);return ()=>window.removeEventListener('focus',reload)
  },[])
  useEffect(()=>{
    if(!id||!info)return
    const controller=new AbortController();setDetailError('');setDetail(null)
    request<Detail>('turnos/'+id,{signal:controller.signal}).then(result=>{if(!controller.signal.aborted)setDetail(result)}).catch(e=>{if(!controller.signal.aborted)setDetailError(message(e))})
    return ()=>controller.abort()
  },[id,info])
  function close() {setId(0);setEditing(false);setDetail(null);setDetailError('')}
  function selectDay(value:string) {setDay(value);setNotice('');window.history.replaceState(null,'','/?dia='+value)}
  function saved(value:Detail){if(booking){setConfirmation(value);window.scrollTo(0,0)}else{setDay(value.day);setDetail(value);setEditing(false);refresh(v=>v+1);setNotice('Se guardaron los cambios del turno '+value.code+'.');window.history.replaceState(null,'','/?dia='+value.day)}}

  return <><a className="skip" href="#principal">Saltar al contenido</a><SiteHeader booking={booking}/><main id="principal" className="container"><Hero booking={booking} day={day}/>
    {notice&&<p role="status" className="notice">{notice}</p>}
    {initError?<ErrorBox retry={()=>setBoot(n=>n+1)}>{initError}</ErrorBox>:!info||!day?<section className="card loading" role="status">Abriendo tu taller…</section>:booking?confirmation?<Confirmation detail={confirmation} info={info} another={()=>setConfirmation(null)}/>:<div className="reserve-grid"><section className="card form-card"><h2>Nueva reserva</h2><ReservationForm info={info} initialDay={day} onSaved={saved}/></section><aside className="aside-stack"><WorkshopInfo/><section className="card tips"><CarFront size={24}/><h2>Al llegar</h2><p>Tené a mano el código de reserva que aparece al confirmar el turno.</p></section></aside></div>:<AgendaDay info={info} day={day} board={board} choose={selectDay} open={setId} retry={()=>refresh(v=>v+1)} loadError={boardError}/>}
    </main><footer className="footer"><span>Biela <i>/</i> Turnos de taller</span><a href="https://github.com/AlanGarcilazo/biela-turnos-taller"><Code2 size={16}/>Ver código</a></footer>
    {id!==0&&info&&<Modal title={editing?(detail?.assigned?'Reprogramar turno':'Asignar mecánico'):'Detalle del turno'} close={close}>{detailError?<ErrorBox>{detailError}</ErrorBox>:!detail?<p className="loading">Consultando el turno…</p>:editing?<ReservationForm info={info} initialDay={detail.day} current={detail} onSaved={saved} onCancel={()=>setEditing(false)}/>:<BookingDetail data={detail} info={info} edit={()=>setEditing(true)}/>}</Modal>}
  </>
}
