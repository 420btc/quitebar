import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, authActive, verifySession } from '@/lib/session'

const publicRoutes = ['/api/session', '/api/health']

function requiresAdmin(request: NextRequest) {
  const { pathname } = request.nextUrl
  const method = request.method
  if (pathname === '/api/state' && method === 'PUT') return true
  if (pathname === '/api/backup' && method === 'POST') return true
  if (pathname.startsWith('/api/tables')) return true
  if (pathname.startsWith('/api/import-whatsapp')) return true
  if (pathname.startsWith('/api/analyze-whatsapp')) return true
  if (pathname.startsWith('/api/favorites') && method === 'DELETE') return true
  return false
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (publicRoutes.some(route => pathname.startsWith(route))) return NextResponse.next()

  if (!authActive()) {
    const headers = new Headers(request.headers)
    headers.set('x-tpv-role', 'admin')
    return NextResponse.next({ request: { headers } })
  }

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value)
  if (!session) return NextResponse.json({ error: 'Sesión no válida. Vuelve a entrar.' }, { status: 401 })
  if (requiresAdmin(request) && session.role !== 'admin') {
    return NextResponse.json({ error: 'Solo gerencia puede hacer esta acción.' }, { status: 403 })
  }

  const headers = new Headers(request.headers)
  headers.set('x-tpv-role', session.role)
  headers.set('x-tpv-user', encodeURIComponent(session.name))
  return NextResponse.next({ request: { headers } })
}

export const config = { matcher: ['/api/:path*'] }
