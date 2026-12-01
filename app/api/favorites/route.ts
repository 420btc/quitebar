import { NextResponse } from 'next/server'
import { updateState, type Favorite } from '@/lib/bar-db'
export const runtime='nodejs'
export async function PATCH(request:Request){
 try{
  const {original,favorite}=await request.json() as {original?:string;favorite:Favorite}
  const name=favorite?.name?.trim()
  if(!name)return NextResponse.json({error:'Nombre no válido'},{status:400})
  const usual=[...new Set((favorite.usual??[]).map(value=>value.trim()).filter(Boolean))].slice(0,12)
  const state=await updateState(s=>{
    const index=original?s.favorites.findIndex(entry=>entry.name===original):-1
    if(index>=0)s.favorites[index]={name,usual}
    else if(!s.favorites.some(entry=>entry.name.toLowerCase()===name.toLowerCase()))s.favorites.push({name,usual})
    s.favorites=[...s.favorites].sort((a,b)=>a.name.localeCompare(b.name,'es'))
    s.favoritesSynced=true
  })
  return NextResponse.json(state)
 }catch{return NextResponse.json({error:'No se pudo guardar el habitual'},{status:400})}
}
export async function DELETE(request:Request){
 try{
  const {name}=await request.json() as {name:string}
  if(!name)return NextResponse.json({error:'Nombre no válido'},{status:400})
  const state=await updateState(s=>{s.favorites=s.favorites.filter(entry=>entry.name!==name);s.favoritesSynced=true})
  return NextResponse.json(state)
 }catch{return NextResponse.json({error:'No se pudo eliminar el habitual'},{status:400})}
}
