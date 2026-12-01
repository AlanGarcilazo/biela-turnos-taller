import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

const origin=process.env.BIELA_TEST_ORIGIN || 'http://127.0.0.1:8094'
async function call(token,path,body,key=body?randomUUID():undefined) {
  const headers={Accept:'application/json','X-Biela-Workspace':token}
  if(body)headers['Content-Type']='application/json'
  if(key)headers['Idempotency-Key']=key
  const response=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined})
  return {status:response.status,data:await response.json()}
}
async function start() {
  const token=randomUUID()
  const opened=await call(token,'iniciar',{})
  assert.equal(opened.status,200,JSON.stringify(opened.data))
  return {token,day:opened.data.suggested,info:opened.data}
}
const book=(day,changes={})=>({day,minute:900,mechanic:1,service:'aceite',customer:'Cliente de prueba',vehicle:'Auto de prueba',...changes})
function available(result,minute,id) {
  assert.equal(result.status,200,JSON.stringify(result.data))
  return result.data.times.find(s=>s.minute===minute)?.mechanics.includes(id) ?? false
}
test('dos clientes concurrentes, intervalos superpuestos y mecánicos independientes',async()=>{
  const {token,day}=await start()
  const payload=book(day,{service:'diagnostico',minute:840})
  const results=await Promise.all([call(token,'turnos',payload),call(token,'turnos',{...payload,customer:'Otra persona'})])
  assert.deepEqual(results.map(x=>x.status).sort(),[201,409],JSON.stringify(results))
  const detail=results.find(r=>r.status===201).data
  assert.equal(detail.duration,90)
  for(const minute of [840,870,900]) {
    const collision=await call(token,'turnos',book(day,{minute}))
    assert.equal(collision.status,409)
  }
  assert.equal((await call(token,'turnos',book(day,{minute:870,mechanic:2}))).status,201)
  assert.equal((await call(token,'turnos',book(day,{minute:930}))).status,201)
})
test('reprogramar libera todo el horario anterior y un conflicto conserva la reserva',async()=>{
  const {token,day}=await start()
  const first=await call(token,'turnos',book(day,{service:'frenos',minute:870}))
  assert.equal(first.status,201)
  const {id,version}=first.data
  const collision=await call(token,'turnos',book(day,{minute:930,mechanic:2}))
  assert.equal(collision.status,201)
  assert.equal((await call(token,'turnos/'+id,{day,minute:930,mechanic:2,version})).status,409)
  assert.equal(available(await call(token,'horarios/'+day+'/aceite/1/0'),870,1),false)
  const moved=await call(token,'turnos/'+id,{day,minute:570,mechanic:2,version})
  assert.equal(moved.status,200,JSON.stringify(moved.data))
  assert.equal(moved.data.version,2)
  assert.deepEqual(moved.data.history.map(e=>e.action),['reprogramado','reservado'])
  assert.equal(available(await call(token,'horarios/'+day+'/aceite/1/0'),870,1),true)
  assert.equal(available(await call(token,'horarios/'+day+'/aceite/2/0'),600,2),false)
  assert.equal((await call(token,'turnos/'+id,{day,minute:630,mechanic:2,version})).status,409)
  const reassigned=await call(token,'turnos/'+id,{day,minute:570,mechanic:1,version:2})
  assert.equal(reassigned.status,200)
  assert.equal(reassigned.data.history[0].action,'reasignado')
})
test('misma operación se guarda una vez y los talleres quedan aislados',async()=>{
  const {token,day}=await start(), other=await start()
  const key=randomUUID(), body=book(day,{mechanic:0})
  const pair=await Promise.all([call(token,'turnos',body,key),call(token,'turnos',body,key)])
  assert.equal(pair[0].status,201); assert.equal(pair[1].status,201)
  assert.equal(pair[0].data.id,pair[1].data.id)
  const board=await call(token,'agenda/'+day)
  assert.equal(board.data.bookings.filter(b=>b.customer===body.customer).length,1)
  assert.equal((await call(token,'turnos',{...body,vehicle:'Otro auto'},key)).status,409)
  assert.equal((await call(other.token,'turnos/'+pair[0].data.id)).status,404)
  assert.equal((await call(other.token,'turnos/'+pair[0].data.id,{day,minute:570,mechanic:2,version:1})).status,404)
  assert.equal((await call(other.token,'agenda/'+day)).data.bookings.some(b=>b.customer===body.customer),false)
})
test('valida calendario, duración, especialidad y datos del cliente',async()=>{
  const {token,day}=await start()
  for(const changes of [{minute:555},{minute:990,service:'diagnostico'},{mechanic:3,service:'alineacion'},{day:'2026-02-31'},{day:'2000-01-01'},{customer:' '},{vehicle:'a'.repeat(81)}]) {
    assert.equal((await call(token,'turnos',book(day,changes))).status,422,JSON.stringify(changes))
  }
  assert.equal((await call('invalid','agenda/'+day)).status,401)
  assert.equal((await call(randomUUID(),'agenda/'+day)).status,401)
  assert.equal((await call(token,'estado')).data.database,'ok')
})

test('una reserva sin preferencia conserva capacidad hasta asignar el mecánico',async()=>{
  const {token,day}=await start()
  const pending=await call(token,'turnos',book(day,{mechanic:0,minute:900}))
  assert.equal(pending.status,201,JSON.stringify(pending.data))
  assert.equal(pending.data.assigned,false)
  assert.equal(pending.data.history[0].mechanic,0)
  const mechanic=pending.data.mechanic
  assert.equal((await call(token,'turnos',book(day,{mechanic,minute:900}))).status,409)
  const assigned=await call(token,'turnos/'+pending.data.id,{day,minute:900,mechanic,version:1})
  assert.equal(assigned.status,200,JSON.stringify(assigned.data))
  assert.equal(assigned.data.assigned,true)
  assert.equal(assigned.data.history[0].action,'asignado')
  const unchanged=await call(token,'turnos/'+pending.data.id,{day,minute:900,mechanic,version:2})
  assert.equal(unchanged.status,422)
})
