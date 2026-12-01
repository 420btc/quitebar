import { NextResponse } from 'next/server'
import { updateState, type WaiterPrefs } from '@/lib/bar-db'
export const runtime='nodejs'
export async function PATCH(request:Request){
 try{
  const {waiter,prefs}=await request.json() as {waiter:string;prefs:WaiterPrefs}
  if(!waiter||!prefs||!Array.isArray(prefs.zoneOrder)||!Array.isArray(prefs.categoryOrder))return NextResponse.json({error:'Preferencias no válidas'},{status:400})
  const state=await updateState(s=>{s.prefs={...(s.prefs??{}),[waiter]:prefs}})
  return NextResponse.json(state)
 }catch{return NextResponse.json({error:'No se pudieron guardar los ajustes'},{status:400})}
}
