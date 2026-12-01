import { NextResponse } from 'next/server'
import { updateState } from '@/lib/bar-db'
export const runtime='nodejs'
export async function PATCH(request:Request){try{const {locations}=await request.json() as {locations:string[]};if(!Array.isArray(locations)||locations.some(x=>typeof x!=='string'))return NextResponse.json({error:'Mesas no válidas'},{status:400});const state=await updateState(s=>{s.locations=locations});return NextResponse.json(state)}catch{return NextResponse.json({error:'No se pudo actualizar las mesas'},{status:400})}}
