export type Service = { id: string; name: string; duration: number }
export type Mechanic = { id: number; name: string; initials: string; role: string; services: string[] }
export type Info = { today: string; suggested: string; limit: string; opens: number; closes: number; step: number; services: Service[]; mechanics: Mechanic[] }
export type Booking = { id: number; code: string; service: string; customer: string; vehicle: string; day: string; minute: number; duration: number; mechanic: number; assigned: boolean; version: number }
export type Change = { action: string; day: string; minute: number; mechanic: number; created_utc: string }
export type Detail = Booking & { history: Change[] }
export type Availability = { day: string; times: { minute: number; mechanics: number[] }[] }
export type Board = { day: string; bookings: Booking[] }

let session: string | undefined
export function workspace() {
  if (session) return session
  const storageKey = 'biela-taller-v1'
  let saved = localStorage.getItem(storageKey)
  if (!saved || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(saved)) {
    saved = crypto.randomUUID()
    localStorage.setItem(storageKey, saved)
  }
  session = saved
  return saved
}

export class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

export async function request<T>(path: string, options: { body?: Record<string, unknown>; key?: string; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Biela-Workspace': workspace(), Accept: 'application/json' }
  if (options.body) headers['Content-Type'] = 'application/json'
  if (options.key) headers['Idempotency-Key'] = options.key
  const response = await fetch('/api/' + path, {
    method: options.body ? 'POST' : 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined,
    cache: 'no-store', signal: options.signal,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) throw new RequestError(data?.message || 'El taller no pudo responder. Volvé a intentar.', response.status)
  return data as T
}

export function message(error: unknown) {
  return error instanceof Error && !(error instanceof TypeError) ? error.message : 'No se pudo conectar con el taller. Revisá tu conexión y volvé a intentar.'
}

export function time(minute: number) {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
}
export function addDays(day: string, count: number) {
  const date = new Date(day + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0,10)
}
export function weekOf(day: string) {
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay()
  const monday = addDays(day, -((weekday + 6) % 7))
  return Array.from({length: 5}, (_, i) => addDays(monday, i))
}
export function isWeekday(day: string) {
  const n = new Date(day + 'T12:00:00Z').getUTCDay()
  return n >= 1 && n <= 5
}
export function formatted(day: string, options: Intl.DateTimeFormatOptions = {weekday: 'long', day: 'numeric', month: 'long'}) {
  return new Intl.DateTimeFormat('es-AR', {...options, timeZone:'UTC'}).format(new Date(day + 'T12:00:00Z'))
}
export function titleCase(value: string) { return value.charAt(0).toUpperCase() + value.slice(1) }
export function duration(mins: number) {
  const hours = Math.floor(mins / 60), rest = mins % 60
  return [hours ? hours + ' h' : '', rest ? rest + ' min' : ''].filter(Boolean).join(' ') || '0 h'
}
