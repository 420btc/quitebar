import { NextResponse } from 'next/server'
import { storageMode } from '@/lib/bar-db'

export const runtime = 'nodejs'

export async function GET() {
  const ok = storageMode === 'redis' || !process.env.VERCEL
  return NextResponse.json({ ok, storage: storageMode, time: new Date().toISOString() }, { status: ok ? 200 : 503 })
}
