import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { SESSION_COOKIE, authActive, hasSessionSecret, sessionExpiry, sessionMaxAge, signSession, verifySession, type Role } from '@/lib/session'

export const runtime = 'nodejs'

type User = { name: string; pin: string; role: Role }

function readUsers(): User[] {
  const raw = process.env.TPV_USERS?.trim()
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, { pin?: string; role?: string }>
      return Object.entries(parsed)
        .map(([name, value]) => ({ name, pin: String(value?.pin ?? '').trim(), role: (value?.role === 'admin' ? 'admin' : 'staff') as Role }))
        .filter(user => Boolean(user.name && user.pin))
    } catch {
      return []
    }
  }
  const single = process.env.TPV_PIN?.trim()
  if (single) return [{ name: 'Equipo', pin: single, role: 'admin' }]
  if (process.env.NODE_ENV !== 'production') {
    return [
      { name: 'Topete', pin: '1234', role: 'admin' },
      { name: 'Diego', pin: '2345', role: 'staff' },
      { name: 'Rosi', pin: '3456', role: 'staff' },
      { name: 'M', pin: '4567', role: 'staff' },
    ]
  }
  return []
}

export async function GET() {
  const required = authActive()
  if (!required) {
    return NextResponse.json({ authenticated: true, authRequired: false, session: { name: 'Equipo', role: 'admin' } })
  }
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  const session = await verifySession(token)
  return NextResponse.json({ authenticated: Boolean(session), authRequired: true, session: session ? { name: session.name, role: session.role } : null })
}

export async function POST(request: Request) {
  let body: { name?: string; pin?: string }
  try {
    body = await request.json() as { name?: string; pin?: string }
  } catch {
    return NextResponse.json({ error: 'Petición no válida' }, { status: 400 })
  }
  const users = readUsers()
  if (!hasSessionSecret()) return NextResponse.json({ error: 'Falta TPV_SECRET en el servidor. Configúralo antes de entrar.' }, { status: 503 })
  if (!users.length) return NextResponse.json({ error: 'No hay usuarios configurados. Define TPV_USERS en el servidor.' }, { status: 503 })
  const name = body.name?.trim()
  const pin = body.pin?.trim()
  if (!name || !pin) return NextResponse.json({ error: 'Escribe tu nombre y el PIN' }, { status: 400 })
  const user = users.find(entry => entry.name.toLowerCase() === name.toLowerCase() && entry.pin === pin)
  if (!user) return NextResponse.json({ error: 'Nombre o PIN incorrecto' }, { status: 401 })
  const token = await signSession({ name: user.name, role: user.role, exp: sessionExpiry() })
  const response = NextResponse.json({ name: user.name, role: user.role })
  response.cookies.set({ name: SESSION_COOKIE, value: token, httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: sessionMaxAge() })
  return response
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  response.cookies.set({ name: SESSION_COOKIE, value: '', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 0 })
  return response
}
