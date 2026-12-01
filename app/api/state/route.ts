import { NextResponse } from 'next/server'
import { readState, writeState, type BarState } from '@/lib/bar-db'
export const runtime = 'nodejs'
export async function GET(){try{return NextResponse.json(await readState(),{headers:{'Cache-Control':'no-store'}})}catch(error){return NextResponse.json({error:error instanceof Error?error.message:'No se pudo leer el estado'},{status:503})}}
export async function PUT(request:Request){
  try { const body=await request.json() as BarState; if(!body || !Array.isArray(body.products) || !Array.isArray(body.orders) || !Array.isArray(body.locations)) return NextResponse.json({error:'Estado no válido'},{status:400}); await writeState(body); return NextResponse.json(await readState()) }
  catch { return NextResponse.json({error:'No se pudo guardar el estado'},{status:400}) }
}
