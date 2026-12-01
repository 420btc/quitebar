export type Role = 'staff' | 'admin'
export type Session = { name: string; role: Role; exp: number }

export const SESSION_COOKIE = 'tpv_session'
const SESSION_HOURS = 12
export const AUTH_FROM_DATE = process.env.TPV_AUTH_FROM?.trim() || '2026-12-05'

export function authActive() {
  const activation = Date.parse(`${AUTH_FROM_DATE}T00:00:00+01:00`)
  if (Number.isNaN(activation)) return true
  return Date.now() >= activation
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}

async function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

export function sessionSecret() {
  return process.env.TPV_SECRET?.trim() || 'quite-dev-secret'
}

export function hasSessionSecret() {
  return Boolean(process.env.TPV_SECRET?.trim()) || process.env.NODE_ENV !== 'production'
}

export function sessionExpiry() {
  return Date.now() + SESSION_HOURS * 60 * 60 * 1000
}

export function sessionMaxAge() {
  return SESSION_HOURS * 60 * 60
}

export async function signSession(session: Session) {
  const payload = toBase64Url(encoder.encode(JSON.stringify(session)))
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(sessionSecret()), encoder.encode(payload))
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token || !hasSessionSecret()) return null
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  try {
    const valid = await crypto.subtle.verify('HMAC', await hmacKey(sessionSecret()), fromBase64Url(signature), encoder.encode(payload))
    if (!valid) return null
    const session = JSON.parse(decoder.decode(fromBase64Url(payload))) as Session
    if (!session?.name || (session.role !== 'staff' && session.role !== 'admin')) return null
    if (!session.exp || session.exp < Date.now()) return null
    return session
  } catch {
    return null
  }
}
