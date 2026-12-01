import { NextResponse } from 'next/server'
import { storageMode } from '@/lib/bar-db'
import { AUTH_FROM_DATE, authActive } from '@/lib/session'

export const runtime = 'nodejs'

export async function GET() {
  const ok = storageMode === 'redis' || !process.env.VERCEL
  return NextResponse.json({ ok, storage: storageMode, auth: { required: authActive(), from: AUTH_FROM_DATE }, time: new Date().toISOString() }, { status: ok ? 200 : 503 })
}
