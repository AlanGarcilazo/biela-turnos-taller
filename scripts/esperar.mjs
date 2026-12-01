const started = Date.now()
const origin = process.env.BIELA_TEST_ORIGIN || 'http://127.0.0.1:8094'
let last = 'Sin respuesta'
for (;;) {
  try {
    const response = await fetch(origin+'/api/estado',{signal:AbortSignal.timeout(5000)})
    const data = await response.json()
    if (response.ok && data.service==='Biela' && data.database==='ok') break
    last = 'Respuesta HTTP ' + response.status
  } catch (err) { last = err.message }
  if (Date.now()-started > 150000) throw new Error('La API no arrancó. '+last)
  await new Promise(done=>setTimeout(done,1500))
}
console.log('WordPress y la base de Biela responden.')
