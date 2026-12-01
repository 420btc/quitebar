import { NextResponse } from 'next/server'
import { readState, writeState, type BarState } from '@/lib/bar-db'
export const runtime='nodejs'
export async function GET(){return NextResponse.json(await readState())}
export async function POST(request:Request){
 try{
  const state=await request.json() as BarState
  if(!state||!Array.isArray(state.products)||!Array.isArray(state.locations)||!Array.isArray(state.favorites)||!Array.isArray(state.orders)||!Array.isArray(state.history))return NextResponse.json({error:'La copia no es válida'},{status:400})
  await writeState(state)
  return NextResponse.json(await readState())
 }catch{return NextResponse.json({error:'No se pudo restaurar la copia'},{status:400})}
}
