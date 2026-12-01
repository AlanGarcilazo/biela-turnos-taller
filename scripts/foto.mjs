import { access, writeFile } from 'node:fs/promises'
const output = 'web/public/taller.jpg'
try { await access(output) } catch {
  const url = 'https://images.unsplash.com/photo-1640291167497-d9e994ad2b52?fit=crop&w=1100&h=680&q=83&fm=jpg'
  const response = await fetch(url, {signal: AbortSignal.timeout(30000)})
  if (!response.ok) throw new Error('No se pudo descargar la fotografía del taller.')
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes.length < 12000) throw new Error('La fotografía recibida no es un JPEG válido.')
  await writeFile(output, bytes)
}
