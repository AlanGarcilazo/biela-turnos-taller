import { randomUUID } from 'node:crypto'
import { readFile,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const [mode,file]=process.argv.slice(2)
const url='http://127.0.0.1:8094/api/'
async function query(token,path,body) {
  const response=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Biela-Workspace':token,'Idempotency-Key':randomUUID()},body:body?JSON.stringify(body):undefined})
  const value=await response.json()
  assert.ok(response.ok,JSON.stringify(value))
  return value
}
if(mode==='write'){
  const token=randomUUID(), info=await query(token,'iniciar',{})
  const turn=await query(token,'turnos',{day:info.suggested,minute:960,mechanic:2,service:'aceite',customer:'Prueba de persistencia',vehicle:'Auto de prueba'})
  await writeFile(file,JSON.stringify({token,id:turn.id}),{mode:0o600})
} else {
  const data=JSON.parse(await readFile(file,'utf8'))
  const turn=await query(data.token,'turnos/'+data.id)
  assert.equal(turn.customer,'Prueba de persistencia')
  assert.equal(turn.history.length,1)
}
